import { createClient } from "@supabase/supabase-js";
import { serverEnv } from "@/env";

// Service-role client only — this module is never given the anon key.
// The service role bypasses storage.objects RLS entirely (Supabase's
// equivalent of a Postgres superuser for Storage), which is exactly why
// every signed URL in this app is minted server-side: a client holding
// only the anon key has no path that reaches these buckets directly
// (ARCHITECTURE.md §8.2 layer 4 — enforced independently in
// supabase/migrations/20260811050000_storage.sql).
const supabaseAdmin = createClient(serverEnv.SUPABASE_URL, serverEnv.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export const storageAdmin = supabaseAdmin.storage;
