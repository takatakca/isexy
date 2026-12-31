-- 0018: discovery, privacy and match settings that were saved but ignored.
--
-- Additive: functions and one trigger; no table, column, policy or row changes.
--   A. get_discover_feed: maximum distance, Global, "further away", "slightly
--      out of my range" and the preference filters (same signature and columns).
--   B. Active Status: the inbox only shows what the member chose to show.
--   C. Send Read Receipts: get_match_privacy tells the sender whether to show them.
--   D. Photo Verified Chat: enforced when a message is sent.
-- distance_preference is always in kilometres; the app converts for display.

-- A. Discover ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION isexy.get_discover_feed(
  p_limit INTEGER DEFAULT 30,
  p_exclude UUID[] DEFAULT '{}',
  p_verified_only BOOLEAN DEFAULT false,
  p_interests TEXT[] DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  first_name TEXT,
  birth_date DATE,
  bio TEXT,
  city TEXT,
  job_title TEXT,
  company TEXT,
  school TEXT,
  is_verified BOOLEAN,
  interests TEXT[],
  distance_km INTEGER,
  photos TEXT[]
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
  WITH me AS (
    SELECT p.*
    FROM profiles p
    WHERE p.user_id = auth.uid()
    LIMIT 1
  ),
  -- Caller's preferences (Settings). Parsed defensively: a malformed value
  -- falls back to the default instead of breaking the deck.
  my_prefs AS (
    SELECT
      CASE WHEN (up.settings #>> '{discovery,minPhotos}') ~ '^[0-9]{1,2}$'
           THEN least(9, greatest(1, (up.settings #>> '{discovery,minPhotos}')::int)) ELSE 1 END AS min_photos,
      coalesce(up.settings #>> '{discovery,requireBio}', 'false') = 'true' AS require_bio,
      coalesce(up.settings #>> '{discovery,sortBy}', '') = 'recent' AS recent_first,
      coalesce(up.settings #>> '{discovery,global}', 'false') = 'true' AS go_global,
      -- Both default to on, like the switches in Settings.
      coalesce(up.settings #>> '{discovery,showFurtherAway}', 'true') <> 'false' AS further_away,
      coalesce(up.settings #>> '{discovery,showOutOfAgeRange}', 'true') <> 'false' AS out_of_age,
      CASE WHEN jsonb_typeof(up.settings #> '{discovery,filters}') = 'object'
           THEN up.settings #> '{discovery,filters}' ELSE '{}'::jsonb END AS wanted
    FROM me LEFT JOIN user_preferences up ON up.user_id = me.user_id
  ),
  -- Settings › Block Contacts: the caller's private list (emails, phone digits)…
  my_contacts AS (
    SELECT
      nullif(lower(btrim(coalesce(x->>'email', ''))), '') AS email,
      nullif(regexp_replace(coalesce(x->>'phone', ''), '[^0-9]', '', 'g'), '') AS phone
    FROM me
    JOIN user_preferences up ON up.user_id = me.user_id
    CROSS JOIN LATERAL jsonb_array_elements(
      CASE WHEN jsonb_typeof(up.settings -> 'blockedContacts') = 'array'
           THEN up.settings -> 'blockedContacts' ELSE '[]'::jsonb END
    ) x
    WHERE jsonb_typeof(x) = 'object'
  ),
  -- …and the caller's own sign-in email and phone, to honour other members' lists.
  my_identity AS (
    SELECT
      nullif(lower(btrim(coalesce(au.email, ''))), '') AS email,
      nullif(regexp_replace(coalesce(au.phone, ''), '[^0-9]', '', 'g'), '') AS phone
    FROM auth.users au
    WHERE au.id = auth.uid()
  ),
  window_ AS (
    SELECT
      (current_date - make_interval(years => greatest(18, coalesce(me.age_min, 18))))::date AS max_birth,
      ((current_date - make_interval(years => least(99, coalesce(me.age_max, 99)) + 1))::date + 1) AS min_birth,
      -- "Slightly out of my range": 3 years on each side, never under 18.
      (current_date - make_interval(years => greatest(18, coalesce(me.age_min, 18)
        - CASE WHEN mp.out_of_age THEN 3 ELSE 0 END)))::date AS max_birth_wide,
      ((current_date - make_interval(years => least(99, coalesce(me.age_max, 99)
        + CASE WHEN mp.out_of_age THEN 3 ELSE 0 END) + 1))::date + 1) AS min_birth_wide
    FROM me, my_prefs mp
  ),
  candidates AS (
    SELECT
      c.*,
      (SELECT array_agg(ph.photo_url ORDER BY ph.position)
         FROM profile_photos ph WHERE ph.profile_id = c.id) AS photo_urls,
      CASE
        WHEN me.latitude IS NOT NULL AND c.latitude IS NOT NULL THEN
          round(6371 * 2 * asin(sqrt(
            power(sin(radians(c.latitude - me.latitude) / 2), 2) +
            cos(radians(me.latitude)) * cos(radians(c.latitude)) *
            power(sin(radians(coalesce(c.longitude, 0) - coalesce(me.longitude, 0)) / 2), 2)
          )))::int
      END AS dist,
      c.birth_date BETWEEN window_.min_birth AND window_.max_birth AS age_ok,
      me.distance_preference AS max_km
    FROM profiles c, me, window_
    WHERE c.id <> me.id
      AND c.is_active = true
      AND coalesce(c.shadow_banned, false) = false
      AND c.first_name IS NOT NULL
      AND c.birth_date BETWEEN window_.min_birth_wide AND window_.max_birth_wide
      AND (NOT p_verified_only OR c.is_verified = true)
      AND NOT (c.id = ANY (coalesce(p_exclude, '{}')))
      AND (
        p_interests IS NULL OR cardinality(p_interests) = 0 OR EXISTS (
          SELECT 1 FROM unnest(coalesce(c.interests, '{}')) i, unnest(p_interests) q
          WHERE lower(i) LIKE '%' || lower(q) || '%'
        )
      )
      AND NOT EXISTS (SELECT 1 FROM swipes s WHERE s.swiper_id = me.id AND s.swiped_id = c.id)
      -- Block Contacts, both ways: nobody on my list, nobody who listed me.
      -- (Never shown to either side; it only keeps them out of each other's deck.)
      AND NOT EXISTS (
        SELECT 1 FROM auth.users au, my_contacts mc
        WHERE au.id = c.user_id
          AND (
            (mc.email IS NOT NULL AND lower(au.email) = mc.email)
            OR (mc.phone IS NOT NULL AND regexp_replace(coalesce(au.phone, ''), '[^0-9]', '', 'g') = mc.phone)
          )
      )
      AND NOT EXISTS (
        SELECT 1
        FROM user_preferences up2
        CROSS JOIN my_identity mi
        CROSS JOIN LATERAL jsonb_array_elements(
          CASE WHEN jsonb_typeof(up2.settings -> 'blockedContacts') = 'array'
               THEN up2.settings -> 'blockedContacts' ELSE '[]'::jsonb END
        ) x
        WHERE up2.user_id = c.user_id
          AND jsonb_typeof(x) = 'object'
          AND (
            (mi.email IS NOT NULL AND lower(btrim(coalesce(x->>'email', ''))) = mi.email)
            OR (mi.phone IS NOT NULL AND regexp_replace(coalesce(x->>'phone', ''), '[^0-9]', '', 'g') = mi.phone)
          )
      )
      -- Their choice: Discovery off or Incognito hides them from the deck,
      -- except from people they already liked.
      AND NOT EXISTS (
        SELECT 1 FROM user_preferences up
        WHERE up.user_id = c.user_id
          AND (
            (up.settings #>> '{discovery,enabled}') = 'false'
            OR (up.settings #>> '{discovery,visibility}') = 'incognito'
          )
          AND NOT EXISTS (
            SELECT 1 FROM swipes l
            WHERE l.swiper_id = c.id AND l.swiped_id = me.id AND l.action IN ('like', 'super_like')
          )
      )
      AND NOT EXISTS (
        SELECT 1 FROM blocks b
        WHERE (b.blocker_id = me.id AND b.blocked_id = c.id)
           OR (b.blocker_id = c.id AND b.blocked_id = me.id)
      )
      -- They match what I'm looking for…
      AND EXISTS (
        SELECT 1 FROM unnest(coalesce(me.interested_in, '{}')) pref
        WHERE normalize_gender(pref) IN ('everyone', normalize_gender(c.gender))
      )
      -- …and I match what they're looking for.
      AND EXISTS (
        SELECT 1 FROM unnest(coalesce(c.interested_in, '{}')) pref
        WHERE normalize_gender(pref) IN ('everyone', normalize_gender(me.gender))
      )
  ),
  scored AS (
    SELECT
      c.*,
      (
        (coalesce(cardinality(c.photo_urls), 0) * 7
         + CASE WHEN length(coalesce(c.bio, '')) >= 10 THEN 20 ELSE 0 END
         + CASE WHEN coalesce(cardinality(c.interests), 0) >= 3 THEN 12 ELSE 0 END
         + CASE WHEN c.is_verified THEN 8 ELSE 0 END
         + CASE WHEN c.job_title IS NOT NULL AND c.job_title <> '' THEN 8 ELSE 0 END
         + CASE WHEN c.school IS NOT NULL AND c.school <> '' THEN 6 ELSE 0 END
         + CASE WHEN c.city IS NOT NULL AND c.city <> '' THEN 6 ELSE 0 END
         -- Preferences rank, they never hide anyone ("without missing out on others").
         + 25 * (
             CASE WHEN c.looking_for = mp.wanted->>'lookingFor' THEN 1 ELSE 0 END
           + CASE WHEN c.relationship_type = mp.wanted->>'relationshipType' THEN 1 ELSE 0 END
           + CASE WHEN c.zodiac = mp.wanted->>'zodiac' THEN 1 ELSE 0 END
           + CASE WHEN c.education = mp.wanted->>'education' THEN 1 ELSE 0 END
           + CASE WHEN c.family_plans = mp.wanted->>'familyPlans' THEN 1 ELSE 0 END
           + CASE WHEN c.communication_style = mp.wanted->>'communicationStyle' THEN 1 ELSE 0 END
           + CASE WHEN c.love_language = mp.wanted->>'loveLanguage' THEN 1 ELSE 0 END
           + CASE WHEN c.drinking = mp.wanted->>'drinking' THEN 1 ELSE 0 END
           + CASE WHEN c.smoking = mp.wanted->>'smoking' THEN 1 ELSE 0 END
           + CASE WHEN c.workout = mp.wanted->>'workout' THEN 1 ELSE 0 END
           + CASE WHEN c.social_media = mp.wanted->>'socialMedia' THEN 1 ELSE 0 END
           + CASE WHEN coalesce(cardinality(c.languages), 0) > 0 AND mp.wanted->'languages' ?| c.languages THEN 1 ELSE 0 END
           + CASE WHEN coalesce(cardinality(c.pets), 0) > 0 AND mp.wanted->'pets' ?| c.pets THEN 1 ELSE 0 END
         ))
        * CASE c.subscription_tier WHEN 'platinum' THEN 2.0 WHEN 'gold' THEN 1.5 WHEN 'plus' THEN 1.2 ELSE 1.0 END
        * CASE
            WHEN c.super_boost_until > now() THEN 5
            WHEN c.last_boost_at > now() - interval '30 minutes' THEN 3
            ELSE 1
          END
      ) AS score,
      -- Not filtered by distance: Global, no maximum, or a distance we cannot measure.
      (mp.go_global OR c.max_km IS NULL OR c.dist IS NULL OR c.dist <= c.max_km) AS near_ok
    FROM candidates c, my_prefs mp
    WHERE cardinality(c.photo_urls) >= mp.min_photos
      AND (NOT mp.require_bio OR length(btrim(coalesce(c.bio, ''))) >= 10)
  )
  SELECT
    s.id, s.first_name, s.birth_date, s.bio, s.city, s.job_title, s.company, s.school,
    coalesce(s.is_verified, false), s.interests, s.dist, s.photo_urls
  FROM scored s, my_prefs mp
  WHERE s.near_ok OR mp.further_away
  -- "Recently Active" (Settings › Control Who You See) puts recent members first.
  -- People outside my distance or age range only come once everyone inside is shown.
  ORDER BY (s.near_ok AND s.age_ok) DESC,
           CASE WHEN mp.recent_first THEN s.last_active_at END DESC NULLS LAST,
           s.score DESC, s.dist ASC NULLS LAST, s.id
  LIMIT greatest(1, least(coalesce(p_limit, 30), 50));
$$;

REVOKE ALL ON FUNCTION isexy.get_discover_feed(INTEGER, UUID[], BOOLEAN, TEXT[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION isexy.get_discover_feed(INTEGER, UUID[], BOOLEAN, TEXT[]) TO authenticated;

-- B. Active Status ---------------------------------------------------------------
-- showActive covers the last 2 hours, showRecentlyActive anything older.
-- Not callable by members: it would reveal another member's settings.
CREATE OR REPLACE FUNCTION isexy.visible_last_active(p_user_id UUID, p_last_active TIMESTAMPTZ)
RETURNS TIMESTAMPTZ
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
  SELECT CASE
    WHEN p_last_active >= now() - interval '2 hours' THEN
      CASE WHEN s.show_active THEN p_last_active
           WHEN s.show_recent THEN now() - interval '2 hours' END
    WHEN s.show_recent THEN p_last_active
  END
  FROM (
    SELECT coalesce(bool_and(up.settings #>> '{activeStatus,showActive}' IS DISTINCT FROM 'false'), true) AS show_active,
           coalesce(bool_and(up.settings #>> '{activeStatus,showRecentlyActive}' IS DISTINCT FROM 'false'), true) AS show_recent
    FROM user_preferences up WHERE up.user_id = p_user_id
  ) s;
$$;

REVOKE ALL ON FUNCTION isexy.visible_last_active(UUID, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION isexy.get_my_conversations()
RETURNS TABLE (
  match_id UUID,
  matched_at TIMESTAMPTZ,
  other_id UUID,
  first_name TEXT,
  photo_url TEXT,
  is_verified BOOLEAN,
  last_active_at TIMESTAMPTZ,
  last_message_at TIMESTAMPTZ,
  last_message_preview TEXT,
  last_message_mine BOOLEAN,
  unread_count INTEGER,
  is_unlocked BOOLEAN
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
  WITH me AS (
    SELECT id, coalesce(is_premium, false) AS premium FROM profiles WHERE user_id = auth.uid() LIMIT 1
  ),
  my_matches AS (
    SELECT m.id, m.matched_at, m.last_message_at,
           CASE WHEN m.profile1_id = me.id THEN m.profile2_id ELSE m.profile1_id END AS other_id
    FROM matches m, me
    WHERE m.is_active = true AND (m.profile1_id = me.id OR m.profile2_id = me.id)
  )
  SELECT
    mm.id,
    mm.matched_at,
    mm.other_id,
    o.first_name,
    (SELECT ph.photo_url FROM profile_photos ph WHERE ph.profile_id = mm.other_id ORDER BY ph.position LIMIT 1),
    coalesce(o.is_verified, false),
    visible_last_active(o.user_id, o.last_active_at),
    coalesce(lm.created_at, mm.last_message_at),
    left(lm.content, 140),
    lm.sender_id = me.id,
    (SELECT count(*)::int FROM messages u WHERE u.match_id = mm.id AND u.sender_id <> me.id AND u.is_read = false),
    me.premium OR EXISTS (
      SELECT 1 FROM conversation_unlocks cu
      WHERE cu.match_id = mm.id AND cu.unlocked_by = me.id AND cu.unlock_type = 'chat'
    )
  FROM my_matches mm
  CROSS JOIN me
  JOIN profiles o ON o.id = mm.other_id
  LEFT JOIN LATERAL (
    SELECT msg.content, msg.created_at, msg.sender_id
    FROM messages msg WHERE msg.match_id = mm.id
    ORDER BY msg.created_at DESC LIMIT 1
  ) lm ON true
  WHERE NOT EXISTS (
    SELECT 1 FROM blocks b
    WHERE (b.blocker_id = me.id AND b.blocked_id = mm.other_id)
       OR (b.blocker_id = mm.other_id AND b.blocked_id = me.id)
  )
  ORDER BY coalesce(lm.created_at, mm.last_message_at, mm.matched_at) DESC;
$$;

REVOKE ALL ON FUNCTION isexy.get_my_conversations() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION isexy.get_my_conversations() TO authenticated;

-- C. Read receipts -----------------------------------------------------------------
-- is_read still changes (unread counts need it); the sender's app hides the
-- "read" ticks when the other member turned receipts off.
CREATE OR REPLACE FUNCTION isexy.get_match_privacy(p_match_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
  SELECT jsonb_build_object('read_receipts',
    coalesce(up.settings #>> '{discovery,readReceipts}', 'true') <> 'false')
  FROM profiles me
  JOIN matches m ON m.id = p_match_id AND me.id IN (m.profile1_id, m.profile2_id)
  JOIN profiles o ON o.id = CASE WHEN m.profile1_id = me.id THEN m.profile2_id ELSE m.profile1_id END
  LEFT JOIN user_preferences up ON up.user_id = o.user_id
  WHERE me.user_id = auth.uid()
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION isexy.get_match_privacy(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION isexy.get_match_privacy(UUID) TO authenticated;

-- D. Photo Verified Chat -------------------------------------------------------------
-- Only counts for a member who is verified (as Settings says).
CREATE OR REPLACE FUNCTION isexy.enforce_photo_verified_chat()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = isexy, extensions
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM matches m
    JOIN profiles sender ON sender.id = NEW.sender_id
    JOIN profiles o ON o.id = CASE WHEN m.profile1_id = NEW.sender_id THEN m.profile2_id ELSE m.profile1_id END
    JOIN user_preferences up ON up.user_id = o.user_id
    WHERE m.id = NEW.match_id
      AND coalesce(sender.is_verified, false) = false
      AND o.is_verified = true
      AND up.settings #>> '{discovery,photoVerifiedChatOnly}' = 'true'
  ) THEN
    RAISE EXCEPTION 'photo_verified_only: this member only receives messages from Photo Verified members'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION isexy.enforce_photo_verified_chat() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS messages_photo_verified_chat ON isexy.messages;
CREATE TRIGGER messages_photo_verified_chat
  BEFORE INSERT ON isexy.messages
  FOR EACH ROW EXECUTE FUNCTION isexy.enforce_photo_verified_chat();
