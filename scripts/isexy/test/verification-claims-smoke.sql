-- Run only in isolated migration CI, inside a rollback transaction.
DO $$
DECLARE
  role_name text;
  privilege_name text;
  primary_key_columns name[];
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH privilege_name IN ARRAY ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE'] LOOP
      IF has_table_privilege(role_name, 'isexy.verification_notification_claims', privilege_name) THEN
        RAISE EXCEPTION '% unexpectedly has % on verification_notification_claims', role_name, privilege_name;
      END IF;
    END LOOP;
  END LOOP;

  IF NOT has_table_privilege('service_role', 'isexy.verification_notification_claims', 'SELECT')
     OR NOT has_table_privilege('service_role', 'isexy.verification_notification_claims', 'INSERT') THEN
    RAISE EXCEPTION 'service_role read/claim permissions missing';
  END IF;
  IF has_table_privilege('service_role', 'isexy.verification_notification_claims', 'UPDATE')
     OR has_table_privilege('service_role', 'isexy.verification_notification_claims', 'DELETE') THEN
    RAISE EXCEPTION 'service_role has unnecessary mutation permissions';
  END IF;

  IF NOT (SELECT relrowsecurity
          FROM pg_class
          WHERE oid = 'isexy.verification_notification_claims'::regclass) THEN
    RAISE EXCEPTION 'RLS missing';
  END IF;

  SELECT array_agg(a.attname ORDER BY k.ordinality)
    INTO primary_key_columns
    FROM pg_constraint c
    CROSS JOIN LATERAL unnest(c.conkey) WITH ORDINALITY AS k(attnum, ordinality)
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = k.attnum
   WHERE c.conrelid = 'isexy.verification_notification_claims'::regclass
     AND c.contype = 'p';
  IF primary_key_columns IS DISTINCT FROM ARRAY['verification_id', 'decision_status']::name[] THEN
    RAISE EXCEPTION 'composite claim key is incorrect: %', primary_key_columns;
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conrelid = 'isexy.verification_notification_claims'::regclass
       AND contype = 'f'
       AND confrelid = 'isexy.cuban_verifications'::regclass
       AND confdeltype = 'c'
  ) THEN
    RAISE EXCEPTION 'verification foreign key with cascade missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1
      FROM pg_constraint
     WHERE conrelid = 'isexy.verification_notification_claims'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) ILIKE '%decision_status%'
       AND pg_get_constraintdef(oid) ILIKE '%approved%'
       AND pg_get_constraintdef(oid) ILIKE '%rejected%'
  ) THEN
    RAISE EXCEPTION 'decision status constraint missing';
  END IF;
END $$;
