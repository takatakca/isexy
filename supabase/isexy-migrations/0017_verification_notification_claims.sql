-- ISEXY-only durable notification claim; no automatic resend after ambiguous failure.
-- One claim per verification and decision status; ambiguous SMTP failure is not retried automatically.
CREATE TABLE IF NOT EXISTS isexy.verification_notification_claims (
 verification_id uuid NOT NULL REFERENCES isexy.cuban_verifications(id) ON DELETE CASCADE,
 decision_status text NOT NULL CHECK (decision_status IN ('approved','rejected')),
 claimed_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (verification_id, decision_status)
);
ALTER TABLE isexy.verification_notification_claims ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON isexy.verification_notification_claims FROM PUBLIC, anon, authenticated, service_role;
GRANT INSERT ON isexy.verification_notification_claims TO service_role;
-- Before deployment: test anonymous/member denial, staff role, persisted status,
-- concurrent duplicate claim, failed SMTP and operator reconciliation.
