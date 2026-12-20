import "server-only";

import { createClient } from "@supabase/supabase-js";

/**
 * SERVER-ONLY Supabase service-role client.
 *
 * SECURITY WARNING:
 * This client bypasses Row Level Security (RLS) using SUPABASE_SERVICE_ROLE_KEY.
 * It must NEVER be imported into any client component or exposed to the browser.
 * Use ONLY inside server-side public route handlers (/api/public/*) or trusted server code.
 */
export function createSupabaseServiceClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY"
    );
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
