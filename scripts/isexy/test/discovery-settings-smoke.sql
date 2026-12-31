-- Smoke tests for 0018_discovery_and_privacy_settings.sql.
-- THROWAWAY local Postgres only (never V1), inside BEGIN / ROLLBACK like ads-smoke.sql.
\set ON_ERROR_STOP on
SET client_min_messages = warning;

CREATE TEMP TABLE results (name text, ok boolean, detail text);
GRANT ALL ON results TO authenticated, anon;

-- 1 me (Montreal, 30-40, 80 km)   2 near          3 far (Toronto, ~500 km)
-- 4 near, 42 (slightly out)       5 near, 50 (well out)   6 no coordinates
INSERT INTO auth.users (id, email)
SELECT ('d15c0000-0000-0000-0000-00000000000' || n)::uuid, 'disc' || n || '@test.ca' FROM generate_series(1, 6) n;
INSERT INTO isexy.profiles (user_id, first_name, birth_date, gender, interested_in, is_active, age_min, age_max, distance_preference, latitude, longitude, zodiac, languages)
SELECT ('d15c0000-0000-0000-0000-00000000000' || n)::uuid, 'Disc' || n,
       (current_date - make_interval(years => age, days => 30))::date, 'zz-test', ARRAY['zz-test'], true, 30, 40, 80, lat, lon, z, l
FROM (VALUES (1, 35, 45.50, -73.57, NULL, NULL::text[]), (2, 35, 45.55, -73.60, NULL, NULL), (3, 35, 43.65, -79.38, 'Leo', ARRAY['French']),
             (4, 42, 45.51, -73.58, NULL, NULL), (5, 50, 45.51, -73.58, NULL, NULL), (6, 36, NULL, NULL, 'Leo', ARRAY['French','English'])) v(n, age, lat, lon, z, l);
INSERT INTO isexy.profile_photos (profile_id, photo_url, position)
SELECT id, 'https://img.test/' || first_name, 0 FROM isexy.profiles WHERE first_name LIKE 'Disc_';

CREATE FUNCTION pg_temp.prefs(n int, s jsonb) RETURNS void LANGUAGE sql AS $$
  INSERT INTO isexy.user_preferences (user_id, preferred_language, settings)
  VALUES (('d15c0000-0000-0000-0000-00000000000' || n)::uuid, 'en', s)
  ON CONFLICT (user_id) DO UPDATE SET settings = excluded.settings $$;
CREATE FUNCTION pg_temp.act(n int) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'd15c0000-0000-0000-0000-00000000000' || n, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', 'd15c0000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true);
END $$;
CREATE FUNCTION pg_temp.deck() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(string_agg(right(first_name, 1), '' ORDER BY o), '')
  FROM isexy.get_discover_feed(50) WITH ORDINALITY f(id, first_name, birth_date, bio, city, job_title, company, school, is_verified, interests, distance_km, photos, o) $$;
CREATE FUNCTION pg_temp.is(name text, got text, want text) RETURNS void LANGUAGE sql AS $$
  INSERT INTO results VALUES (name, got IS NOT DISTINCT FROM want, 'got ' || coalesce(got, 'NULL') || ', want ' || coalesce(want, 'NULL')) $$;

SELECT pg_temp.act(1);
SET ROLE authenticated;
SELECT pg_temp.is('no settings row: in range first, then outside; 50 never', pg_temp.deck(), '2643');
RESET ROLE;
SELECT pg_temp.prefs(1, '{"discovery":{"showFurtherAway":false,"showOutOfAgeRange":false}}');
SELECT pg_temp.is('strict distance and age', pg_temp.deck(), '26');
SELECT pg_temp.prefs(1, '{"discovery":{"showFurtherAway":false,"showOutOfAgeRange":false,"global":true}}');
SELECT pg_temp.is('Global ignores the maximum distance', pg_temp.deck(), '236');
SELECT pg_temp.prefs(1, '{"discovery":{"showFurtherAway":false,"showOutOfAgeRange":true}}');
SELECT pg_temp.is('slightly out of my range, strict distance', pg_temp.deck(), '264');
SELECT pg_temp.prefs(1, '{"discovery":{"showOutOfAgeRange":false,"filters":{"zodiac":"Leo","languages":["French"],"pets":[],"education":""}}}');
SELECT pg_temp.is('preferences rank inside the range, hide nobody', pg_temp.deck(), '623');
SELECT pg_temp.prefs(1, '{"discovery":{"filters":"broken","global":7}}');
SELECT pg_temp.is('malformed settings fall back to the defaults', pg_temp.deck(), '2643');
UPDATE isexy.profiles SET distance_preference = NULL WHERE first_name = 'Disc1';
SELECT pg_temp.prefs(1, '{"discovery":{"showFurtherAway":false,"showOutOfAgeRange":false}}');
SELECT pg_temp.is('no maximum saved: no distance filter', pg_temp.deck(), '236');

-- Inbox: active status and read receipts
INSERT INTO isexy.matches (id, profile1_id, profile2_id, is_active)
SELECT 'd15c0000-0000-0000-0000-0000000000aa', least(a.id, b.id), greatest(a.id, b.id), true
FROM isexy.profiles a, isexy.profiles b WHERE a.first_name = 'Disc1' AND b.first_name = 'Disc2';
INSERT INTO isexy.conversation_unlocks (match_id, unlocked_by, unlock_type)
SELECT id, unnest(ARRAY[profile1_id, profile2_id]), 'chat' FROM isexy.matches WHERE id = 'd15c0000-0000-0000-0000-0000000000aa';
CREATE FUNCTION pg_temp.seen() RETURNS text LANGUAGE sql AS $$
  SELECT coalesce(round(extract(epoch FROM now() - last_active_at) / 60)::text, 'hidden') FROM isexy.get_my_conversations() $$;
UPDATE isexy.profiles SET last_active_at = now() - interval '1 minute' WHERE first_name = 'Disc2';
SET ROLE authenticated;
SELECT pg_temp.is('active: shown by default', pg_temp.seen(), '1');
SELECT pg_temp.is('receipts: on by default', isexy.get_match_privacy('d15c0000-0000-0000-0000-0000000000aa')->>'read_receipts', 'true');
RESET ROLE;
SELECT pg_temp.prefs(2, '{"activeStatus":{"showActive":false},"discovery":{"readReceipts":false}}');
SELECT pg_temp.is('active hidden, recent kept: no closer than 2 h', pg_temp.seen(), '120');
SELECT pg_temp.is('receipts: turned off', isexy.get_match_privacy('d15c0000-0000-0000-0000-0000000000aa')->>'read_receipts', 'false');
SELECT pg_temp.prefs(2, '{"activeStatus":{"showActive":false,"showRecentlyActive":false}}');
SELECT pg_temp.is('both hidden', pg_temp.seen(), 'hidden');
UPDATE isexy.profiles SET last_active_at = now() - interval '5 hours' WHERE first_name = 'Disc2';
SELECT pg_temp.prefs(2, '{"activeStatus":{"showRecentlyActive":false}}');
SELECT pg_temp.is('recent hidden after 2 h', pg_temp.seen(), 'hidden');
SELECT pg_temp.act(3);
SELECT pg_temp.is('receipts: a stranger to the match gets nothing', isexy.get_match_privacy('d15c0000-0000-0000-0000-0000000000aa')::text, NULL);
SELECT pg_temp.is('visible_last_active is not callable by members',
  has_function_privilege('authenticated', 'isexy.visible_last_active(uuid, timestamptz)', 'EXECUTE')::text, 'false');
SELECT pg_temp.is('new RPC is closed to visitors',
  has_function_privilege('anon', 'isexy.get_match_privacy(uuid)', 'EXECUTE')::text, 'false');

-- Photo Verified Chat
CREATE FUNCTION pg_temp.say(n int) RETURNS text LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO isexy.messages (match_id, sender_id, content)
  SELECT 'd15c0000-0000-0000-0000-0000000000aa', id, 'hello' FROM isexy.profiles WHERE first_name = 'Disc' || n;
  RETURN 'sent';
EXCEPTION WHEN insufficient_privilege THEN RETURN split_part(SQLERRM, ':', 1);
END $$;
SELECT pg_temp.prefs(2, '{"discovery":{"photoVerifiedChatOnly":true}}');
SELECT pg_temp.act(1);
SET ROLE authenticated;
SELECT pg_temp.is('verified only: no effect while the member is not verified', pg_temp.say(1), 'sent');
RESET ROLE;
UPDATE isexy.profiles SET is_verified = true WHERE first_name = 'Disc2';
SET ROLE authenticated;
SELECT pg_temp.is('verified only: an unverified sender is refused', pg_temp.say(1), 'photo_verified_only');
RESET ROLE;
SELECT pg_temp.act(2);
SET ROLE authenticated;
SELECT pg_temp.is('verified only: the member can still write', pg_temp.say(2), 'sent');
RESET ROLE;
UPDATE isexy.profiles SET is_verified = true WHERE first_name = 'Disc1';
SELECT pg_temp.act(1);
SET ROLE authenticated;
SELECT pg_temp.is('verified only: a verified sender is accepted', pg_temp.say(1), 'sent');
RESET ROLE;

SELECT CASE WHEN ok THEN 'PASS ' ELSE 'FAIL ' END || name || CASE WHEN ok THEN '' ELSE ' (' || detail || ')' END FROM results;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM results WHERE NOT ok) OR (SELECT count(*) FROM results) <> 20 THEN
    RAISE EXCEPTION 'discovery-settings-smoke failed (% of %)', (SELECT count(*) FROM results WHERE NOT ok), (SELECT count(*) FROM results);
  END IF;
END $$;
