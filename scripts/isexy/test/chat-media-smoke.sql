-- Smoke tests for 0019_chat_media_and_server_checks.sql.
-- THROWAWAY local Postgres only (never V1), inside BEGIN / ROLLBACK like ads-smoke.sql.
\set ON_ERROR_STOP on
SET client_min_messages = warning;
CREATE TEMP TABLE results (name text, ok boolean, detail text);
GRANT ALL ON results TO authenticated, anon;

-- 1 unlocked the chat, 2 is the other member (locked), 3 is a stranger
INSERT INTO auth.users (id, email)
SELECT ('c4a70000-0000-0000-0000-00000000000' || n)::uuid, 'media' || n || '@test.ca' FROM generate_series(1, 3) n;
INSERT INTO isexy.profiles (user_id, first_name, birth_date, gender, interested_in, is_active)
SELECT ('c4a70000-0000-0000-0000-00000000000' || n)::uuid, 'Media' || n, '1990-01-01', 'zz-test', ARRAY['zz-test'], true FROM generate_series(1, 3) n;
INSERT INTO isexy.matches (id, profile1_id, profile2_id, is_active)
VALUES ('c4a70000-0000-0000-0000-0000000000aa', 'c4a70000-0000-0000-0000-000000000001', 'c4a70000-0000-0000-0000-000000000002', true);
INSERT INTO isexy.conversation_unlocks (match_id, unlocked_by, unlock_type)
VALUES ('c4a70000-0000-0000-0000-0000000000aa', 'c4a70000-0000-0000-0000-000000000001', 'chat');

CREATE FUNCTION pg_temp.act(n int) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'c4a70000-0000-0000-0000-00000000000' || n, true);
END $$;
CREATE FUNCTION pg_temp.is(name text, got text, want text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO results VALUES (name, got IS NOT DISTINCT FROM want, 'got ' || coalesce(got, 'NULL') || ', want ' || coalesce(want, 'NULL')) $$;
CREATE FUNCTION pg_temp.path(n int, f text) RETURNS text LANGUAGE sql AS $$
  SELECT 'c4a70000-0000-0000-0000-0000000000aa/c4a70000-0000-0000-0000-00000000000' || n || '/' || f $$;
CREATE FUNCTION pg_temp.upload(p text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO storage.objects (bucket_id, name) VALUES ('isexy-chat-media', p);
  RETURN 'ok';
EXCEPTION WHEN insufficient_privilege THEN RETURN 'refused';
END $$;
CREATE FUNCTION pg_temp.say(n int, p text, t text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO isexy.messages (match_id, sender_id, content, attachment_path, attachment_type)
  VALUES ('c4a70000-0000-0000-0000-0000000000aa', ('c4a70000-0000-0000-0000-00000000000' || n)::uuid, 'x', p, t);
  RETURN 'ok';
EXCEPTION WHEN insufficient_privilege THEN RETURN split_part(SQLERRM, ':', 1);
  WHEN check_violation THEN RETURN 'invalid';
END $$;
CREATE FUNCTION pg_temp.files() RETURNS text LANGUAGE sql AS $$
  SELECT count(*)::text FROM storage.objects WHERE bucket_id = 'isexy-chat-media' $$;

SELECT pg_temp.act(1);
SET ROLE authenticated;
SELECT pg_temp.is('upload to my folder', pg_temp.upload(pg_temp.path(1, 'a.jpg')), 'ok');
SELECT pg_temp.is('not to the other member''s folder', pg_temp.upload(pg_temp.path(2, 'a.jpg')), 'refused');
SELECT pg_temp.is('not outside a match', pg_temp.upload('x/a.jpg'), 'refused');
SELECT pg_temp.is('photo message', pg_temp.say(1, pg_temp.path(1, 'a.jpg'), 'image'), 'ok');
SELECT pg_temp.is('text message', pg_temp.say(1, NULL, NULL), 'ok');
SELECT pg_temp.is('someone else''s file', pg_temp.say(1, pg_temp.path(2, 'a.jpg'), 'image'), 'invalid');
SELECT pg_temp.is('unknown type', pg_temp.say(1, pg_temp.path(1, 'a.jpg'), 'exe'), 'invalid');
SELECT pg_temp.is('path without type', pg_temp.say(1, pg_temp.path(1, 'a.jpg'), NULL), 'invalid');
RESET ROLE;
SELECT pg_temp.act(2);
SET ROLE authenticated;
SELECT pg_temp.is('the other member sees it', pg_temp.files(), '1');
SELECT pg_temp.is('locked chat: no upload', pg_temp.upload(pg_temp.path(2, 'b.jpg')), 'refused');
SELECT pg_temp.is('locked chat: no message', pg_temp.say(2, NULL, NULL), 'chat_locked');
RESET ROLE;
UPDATE isexy.profiles SET is_premium = true WHERE first_name = 'Media2';
SET ROLE authenticated;
SELECT pg_temp.is('Premium opens the chat', pg_temp.say(2, NULL, NULL), 'ok');
SELECT pg_temp.is('Premium can upload', pg_temp.upload(pg_temp.path(2, 'b.wav')), 'ok');
RESET ROLE;
SELECT pg_temp.act(3);
SET ROLE authenticated;
SELECT pg_temp.is('a stranger sees nothing', pg_temp.files(), '0');
RESET ROLE;
INSERT INTO isexy.blocks (blocker_id, blocked_id) VALUES ('c4a70000-0000-0000-0000-000000000002', 'c4a70000-0000-0000-0000-000000000001');
SELECT pg_temp.act(1);
SET ROLE authenticated;
SELECT pg_temp.is('blocked: files hidden', pg_temp.files(), '0');
SELECT pg_temp.is('blocked: no upload', pg_temp.upload(pg_temp.path(1, 'c.jpg')), 'refused');
RESET ROLE;

-- First Impression text (same cases as the app)
SELECT pg_temp.is('contact: ' || t, isexy.has_contact_details(t)::text, w::text) FROM (VALUES
  ('write me a@b.ca', true), ('call (514) 555-0199', true), ('+33 6 12 34 56', true),
  ('insta: ana.b', true), ('add me on snap', true), ('see @ana_b', true), ('1234 Main Street', true), ('55, rue Sherbrooke', true),
  ('I want to go tonight, next week', false), ('2024 2025 were great', false), ('10 km on the road', false)) v(t, w)
;
SELECT pg_temp.is('contact: plain number', isexy.has_contact_details('514 555 0199')::text, 'true');

-- Likes badge
DELETE FROM isexy.blocks WHERE blocked_id = 'c4a70000-0000-0000-0000-000000000001';
SELECT pg_temp.act(3);
INSERT INTO isexy.swipes (swiper_id, swiped_id, action, created_at)
VALUES ('c4a70000-0000-0000-0000-000000000003', 'c4a70000-0000-0000-0000-000000000001', 'like', now() - interval '1 hour');
SELECT pg_temp.act(1);
SET ROLE authenticated;
SELECT pg_temp.is('badge: new like', (SELECT new_likes::text FROM isexy.get_my_badge_counts()), '1');
SELECT isexy.mark_likes_seen();
SELECT pg_temp.is('badge: seen', (SELECT new_likes::text FROM isexy.get_my_badge_counts()), '0');
RESET ROLE;
SELECT pg_temp.act(2);
INSERT INTO isexy.swipes (swiper_id, swiped_id, action, created_at)
VALUES ('c4a70000-0000-0000-0000-000000000002', 'c4a70000-0000-0000-0000-000000000001', 'like', now() + interval '1 second');
SELECT pg_temp.act(1);
SELECT pg_temp.is('badge: only the later like', (SELECT new_likes::text FROM isexy.get_my_badge_counts()), '1');

SELECT CASE WHEN ok THEN 'PASS ' ELSE 'FAIL ' END || name || CASE WHEN ok THEN '' ELSE ' (' || detail || ')' END FROM results;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM results WHERE NOT ok) OR (SELECT count(*) FROM results) <> 31 THEN
    RAISE EXCEPTION 'chat-media-smoke failed (% of %)', (SELECT count(*) FROM results WHERE NOT ok), (SELECT count(*) FROM results);
  END IF;
END $$;
