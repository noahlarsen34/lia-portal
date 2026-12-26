import "server-only";
import { createClient } from "@supabase/supabase-js";
import { assertDemoDatabaseConfiguration } from "@/utils/demo-mode";

export function createAdminClient() {
  assertDemoDatabaseConfiguration();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("Supabase admin environment variables are missing.");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
