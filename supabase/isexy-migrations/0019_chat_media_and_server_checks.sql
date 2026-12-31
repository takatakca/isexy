-- 0019: photos and voice messages in chat, and checks only the app was doing.
--
-- Additive: 3 nullable columns on messages, 1 on user_preferences, one private
-- bucket with its own policies, functions and one trigger. No row changes.
--   A. Chat media: messages.attachment_*, bucket isexy-chat-media.
--   B. Paid chat (owner decision 2026-12-31) enforced when a message is sent.
--   C. First Impression: contact details refused by the server too.
--   D. Likes badge: only likes received since the member last opened Likes.

-- A. Chat media -----------------------------------------------------------------
ALTER TABLE isexy.messages
  ADD COLUMN IF NOT EXISTS attachment_path TEXT,
  ADD COLUMN IF NOT EXISTS attachment_type TEXT,
  ADD COLUMN IF NOT EXISTS attachment_seconds INTEGER;

-- `content` stays filled ("Photo", "Voice message") for the inbox preview and
-- older app versions. The file must sit in the sender's folder of this match.
ALTER TABLE isexy.messages DROP CONSTRAINT IF EXISTS messages_attachment_valid;
ALTER TABLE isexy.messages ADD CONSTRAINT messages_attachment_valid CHECK (
  (attachment_path IS NULL AND attachment_type IS NULL AND attachment_seconds IS NULL)
  OR (
    attachment_path IS NOT NULL AND attachment_type IS NOT NULL
    AND attachment_type IN ('image', 'audio')
    AND attachment_path ~ ('^' || match_id::text || '/' || sender_id::text || '/[A-Za-z0-9-]+\.[a-z0-9]{2,5}$')
    AND (attachment_seconds IS NULL OR attachment_seconds BETWEEN 1 AND 120)
  )
);

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('isexy-chat-media', 'isexy-chat-media', false, 10485760,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'audio/wav', 'audio/webm', 'audio/mp4', 'audio/ogg'])
ON CONFLICT (id) DO NOTHING;

-- Same rule as the inbox: Premium, or this match's chat unlocked by the member.
CREATE OR REPLACE FUNCTION isexy.chat_is_open(p_match_id UUID, p_profile_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = p_profile_id AND is_premium = true)
      OR EXISTS (SELECT 1 FROM conversation_unlocks
                 WHERE match_id = p_match_id AND unlocked_by = p_profile_id AND unlock_type = 'chat');
$$;
REVOKE ALL ON FUNCTION isexy.chat_is_open(UUID, UUID) FROM PUBLIC, anon, authenticated;

-- Path: <match id>/<sender id>/<file>. Both members of an active match without
-- a block can read; only a member who may write in it can add to their folder.
CREATE OR REPLACE FUNCTION isexy.can_use_chat_media(p_path TEXT, p_write BOOLEAN)
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_match isexy.matches%ROWTYPE;
  v_restriction isexy.user_warnings;
BEGIN
  IF v_uid IS NULL OR p_path !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[A-Za-z0-9-]+\.[a-z0-9]{2,5}$' THEN
    RETURN false;
  END IF;
  SELECT * INTO v_match FROM isexy.matches
  WHERE id::text = split_part(p_path, '/', 1) AND is_active = true AND v_uid IN (profile1_id, profile2_id);
  IF NOT FOUND THEN RETURN false; END IF;
  IF EXISTS (
    SELECT 1 FROM isexy.blocks
    WHERE (blocker_id = v_match.profile1_id AND blocked_id = v_match.profile2_id)
       OR (blocker_id = v_match.profile2_id AND blocked_id = v_match.profile1_id)
  ) THEN RETURN false; END IF;
  IF NOT p_write THEN RETURN true; END IF;
  v_restriction := isexy.active_restriction(v_uid);
  RETURN split_part(p_path, '/', 2) = v_uid::text
     AND v_restriction.id IS NULL
     AND isexy.chat_is_open(v_match.id, v_uid);
END;
$$;
REVOKE ALL ON FUNCTION isexy.can_use_chat_media(TEXT, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION isexy.can_use_chat_media(TEXT, BOOLEAN) TO authenticated;

-- No UPDATE or DELETE: what was sent cannot be swapped or removed after a report.
DROP POLICY IF EXISTS "isexy: Match members can view chat media" ON storage.objects;
CREATE POLICY "isexy: Match members can view chat media" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'isexy-chat-media' AND isexy.can_use_chat_media(name, false));
DROP POLICY IF EXISTS "isexy: Members can add chat media to their matches" ON storage.objects;
CREATE POLICY "isexy: Members can add chat media to their matches" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'isexy-chat-media' AND isexy.can_use_chat_media(name, true));

-- B. Paid chat --------------------------------------------------------------------
-- Until now only the app locked the composer. Messages written by the server
-- (no signed-in member) are not concerned.
CREATE OR REPLACE FUNCTION isexy.enforce_chat_open()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT isexy.chat_is_open(NEW.match_id, NEW.sender_id) THEN
    RAISE EXCEPTION 'chat_locked: this conversation needs Premium or a chat unlock' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION isexy.enforce_chat_open() FROM PUBLIC, anon, authenticated;

-- Triggers run by name: after messages_validate_allowed (match, blocks, suspension).
DROP TRIGGER IF EXISTS messages_verify_chat_open ON isexy.messages;
CREATE TRIGGER messages_verify_chat_open
  BEFORE INSERT ON isexy.messages
  FOR EACH ROW EXECUTE FUNCTION isexy.enforce_chat_open();

-- C. First Impression ---------------------------------------------------------------
-- The patterns of src/hooks/useContentModeration.tsx, in PostgreSQL syntax.
CREATE OR REPLACE FUNCTION isexy.has_contact_details(p_text TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
IMMUTABLE
SET search_path = isexy, extensions
AS $$
DECLARE
  c_apps CONSTANT TEXT := '(?:instagram|insta|ig|facebook|fb|messenger|whatsapp|telegram|snapchat|snap|twitter|tiktok|kik|wechat|signal|onlyfans|discord)';
  v TEXT := coalesce(p_text, '');
  v_run TEXT;
  v_digits INTEGER;
BEGIN
  IF v ~* '[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}' THEN RETURN true; END IF;
  FOR v_run IN SELECT m[1] FROM regexp_matches(v, '(\+?\(?\d[\d\s().-]{6,}\d)', 'g') m LOOP
    v_digits := length(regexp_replace(v_run, '\D', '', 'g'));
    IF v_digits >= 10 OR (left(v_run, 1) = '+' AND v_digits >= 8) THEN RETURN true; END IF;
  END LOOP;
  RETURN v ~* ('\y' || c_apps || '\y\s*[:@=-]\s*@?[a-z0-9._]{2,}')
      OR v ~* ('\y(?:add|follow|find|dm|message|text|write|contact|reach)\s+me\s+(?:on|at|via)\s+' || c_apps || '\y')
      OR v ~* ('\ymy\s+' || c_apps || '\y')
      OR v ~* '(?:^|\s)@[a-z0-9._]{3,}'
      OR v ~ '\y\d{1,5}\s+(?:[A-Z][A-Za-z.''-]*\s+){1,3}(?:[Ss]treet|St|[Aa]venue|Ave|[Rr]oad|Rd|[Bb]oulevard|Blvd|[Dd]rive|Dr|[Ll]ane|Ln|[Cc]ourt|Ct|[Cc]rescent|Cres)\y'
      OR v ~* '\y\d{1,5},?\s+(?:rue|avenue|av|boulevard|boul|chemin|ch|rang|montée|place)\s+[a-zà-ÿ''-]+'
      OR v ~* '\ycalle\s+[a-z0-9\s]+(?:,|\s+)?\s*(?:no\.?|#|numero)?\s*\d+';
END;
$$;
REVOKE ALL ON FUNCTION isexy.has_contact_details(TEXT) FROM PUBLIC, anon, authenticated;

-- 0013 body + the contact details check.
CREATE OR REPLACE FUNCTION isexy.set_first_impression(p_swiped_id UUID, p_message TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
DECLARE
  v_me isexy.profiles%ROWTYPE;
  v_message TEXT := btrim(coalesce(p_message, ''));
  v_left INTEGER;
BEGIN
  SELECT * INTO v_me FROM isexy.profiles WHERE user_id = auth.uid() LIMIT 1;
  IF v_me.id IS NULL THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF coalesce(v_me.subscription_tier, 'free') <> 'platinum' THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_platinum');
  END IF;
  IF char_length(v_message) = 0 OR char_length(v_message) > 140 OR isexy.has_contact_details(v_message) THEN
    RETURN jsonb_build_object('success', false, 'error', 'invalid_message');
  END IF;

  SELECT a.weekly_first_impressions INTO v_left
  FROM isexy.allowances a WHERE a.profile_id = v_me.id FOR UPDATE;
  IF v_left IS NOT NULL AND v_left <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'no_first_impressions', 'remaining', 0);
  END IF;

  UPDATE isexy.swipes SET message = v_message
  WHERE swiper_id = v_me.id
    AND swiped_id = p_swiped_id
    AND action = 'super_like'
    AND message IS NULL;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'no_super_like');
  END IF;

  IF v_left IS NOT NULL THEN
    UPDATE isexy.allowances
    SET weekly_first_impressions = weekly_first_impressions - 1, updated_at = now()
    WHERE profile_id = v_me.id;
    v_left := v_left - 1;
  END IF;

  RETURN jsonb_build_object('success', true, 'remaining', v_left);
END;
$$;
REVOKE ALL ON FUNCTION isexy.set_first_impression(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION isexy.set_first_impression(UUID, TEXT) TO authenticated;

-- D. Likes badge ----------------------------------------------------------------------
ALTER TABLE isexy.user_preferences ADD COLUMN IF NOT EXISTS likes_seen_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION isexy.mark_likes_seen()
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
  INSERT INTO user_preferences (user_id, likes_seen_at)
  SELECT p.user_id, now() FROM profiles p WHERE p.user_id = auth.uid()
  ON CONFLICT (user_id) DO UPDATE SET likes_seen_at = excluded.likes_seen_at;
$$;
REVOKE ALL ON FUNCTION isexy.mark_likes_seen() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION isexy.mark_likes_seen() TO authenticated;

-- 0013 body + likes_seen_at.
CREATE OR REPLACE FUNCTION isexy.get_my_badge_counts()
RETURNS TABLE (unread_messages INTEGER, new_likes INTEGER)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
  WITH me AS (
    SELECT p.id, (SELECT up.likes_seen_at FROM isexy.user_preferences up WHERE up.user_id = p.user_id) AS likes_seen_at
    FROM isexy.profiles p WHERE p.user_id = auth.uid() LIMIT 1
  ),
  blocked AS (
    SELECT CASE WHEN b.blocker_id = me.id THEN b.blocked_id ELSE b.blocker_id END AS other_id
    FROM isexy.blocks b, me
    WHERE b.blocker_id = me.id OR b.blocked_id = me.id
  )
  SELECT
    (SELECT count(*)::int
       FROM isexy.matches m
       JOIN isexy.messages msg ON msg.match_id = m.id
      WHERE m.is_active = true
        AND (m.profile1_id = me.id OR m.profile2_id = me.id)
        AND msg.sender_id <> me.id
        AND msg.is_read = false
        AND msg.sender_id NOT IN (SELECT other_id FROM blocked)),
    (SELECT count(*)::int
       FROM isexy.swipes s
       JOIN isexy.profiles liker ON liker.id = s.swiper_id
      WHERE s.swiped_id = me.id
        AND s.action IN ('like', 'super_like')
        AND (me.likes_seen_at IS NULL OR s.created_at > me.likes_seen_at)
        AND liker.is_active = true
        AND coalesce(liker.shadow_banned, false) = false
        AND liker.birth_date <= (current_date - interval '18 years')::date
        AND NOT EXISTS (
          SELECT 1 FROM isexy.swipes mine
          WHERE mine.swiper_id = me.id AND mine.swiped_id = s.swiper_id
        )
        AND s.swiper_id NOT IN (SELECT other_id FROM blocked))
  FROM me;
$$;
REVOKE ALL ON FUNCTION isexy.get_my_badge_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION isexy.get_my_badge_counts() TO authenticated;
