-- Run only in isolated migration CI, inside rollback transaction.
DO $$
BEGIN
 IF has_table_privilege('anon','isexy.verification_notification_claims','INSERT')
 OR has_table_privilege('authenticated','isexy.verification_notification_claims','INSERT')
 OR has_table_privilege('authenticated','isexy.verification_notification_claims','SELECT') THEN
   RAISE EXCEPTION 'member can access notification claims';
 END IF;
 IF NOT has_table_privilege('service_role','isexy.verification_notification_claims','INSERT') THEN
   RAISE EXCEPTION 'service claim permission missing';
 END IF;
 IF NOT (SELECT relrowsecurity FROM pg_class WHERE oid='isexy.verification_notification_claims'::regclass) THEN
   RAISE EXCEPTION 'RLS missing';
 END IF;
 IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='isexy.verification_notification_claims'::regclass AND contype='p' AND array_length(conkey,1)=2) THEN
   RAISE EXCEPTION 'duplicate claim protection missing';
 END IF;
END $$;
