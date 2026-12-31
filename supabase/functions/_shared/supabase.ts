// Every ISEXY edge function talks to TAKATAK V1 through this client so it
// reads and writes the `isexy` schema, never V1's public schema.
import { createClient as createSupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";
export type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.57.2";

export const ISEXY_SCHEMA = "isexy";

export function createClient(url: string, key: string, options: Record<string, unknown> = {}) {
  const existingDb = typeof options.db === "object" && options.db !== null ? (options.db as Record<string, unknown>) : {};
  return createSupabaseClient(url, key, {
    ...options,
    db: { ...existingDb, schema: ISEXY_SCHEMA },
  });
}
