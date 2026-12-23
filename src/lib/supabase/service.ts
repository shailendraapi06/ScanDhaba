import "server-only";

import { createClient } from "@supabase/supabase-js";
import { getServiceRoleEnv } from "@/lib/env";

/**
 * SERVER-ONLY Supabase service-role client.
 *
 * SECURITY WARNING:
 * This client bypasses Row Level Security (RLS) using SUPABASE_SERVICE_ROLE_KEY.
 * It must NEVER be imported into any client component or exposed to the browser.
 * Use ONLY inside server-side public route handlers (/api/public/*) or trusted server code.
 */
export function createSupabaseServiceClient() {
  const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } =
    getServiceRoleEnv();

  return createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
