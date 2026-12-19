#!/usr/bin/env bash
set -euo pipefail
# CI stand-in only. Never run against production.
: "${ISEXY_DB_URL:?isolated database required}"
[[ "${GITHUB_ACTIONS:-}" == true ]] || exit 1
sql() { psql "$ISEXY_DB_URL" -X -qAt -v ON_ERROR_STOP=1 "$@"; }
id=fa000000-0000-4000-8000-000000000017
cleanup() { sql -c "DELETE FROM isexy.cuban_verifications WHERE id='$id'; DELETE FROM isexy.profiles WHERE id='$id' OR user_id='$id'; DELETE FROM public.profiles WHERE id='$id'; DELETE FROM auth.users WHERE id='$id';"; }
trap cleanup EXIT
sql -c "INSERT INTO auth.users(id,email) VALUES ('$id','claim-test@example.invalid'); INSERT INTO isexy.profiles(user_id,first_name,birth_date,gender,interested_in,is_active) VALUES ('$id','Test','1990-01-01','woman',ARRAY['everyone'],true); INSERT INTO isexy.cuban_verifications(id,profile_id,whatsapp_number,carnet_id,verification_status) SELECT '$id',id,'000000000','test','approved' FROM isexy.profiles WHERE user_id='$id';"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"; cleanup' EXIT
claim="INSERT INTO isexy.verification_notification_claims(verification_id,decision_status) VALUES ('$id','approved') ON CONFLICT DO NOTHING RETURNING 1;"
sql -c "BEGIN; SET LOCAL ROLE service_role; $claim SELECT pg_sleep(1); COMMIT;" >"$tmp/a" &
a=$!
sql -c "BEGIN; SET LOCAL ROLE service_role; $claim COMMIT;" >"$tmp/b" &
b=$!
wait "$a"; wait "$b"
[[ $(grep -hxc 1 "$tmp/a" "$tmp/b" | awk '{s+=$1} END {print s}') == 1 ]]
[[ $(sql -c "SELECT count(*) FROM isexy.verification_notification_claims WHERE verification_id='$id'") == 1 ]]
echo "Concurrent PostgreSQL claims: PASS"
