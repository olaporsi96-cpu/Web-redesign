import 'server-only';

import { createClient } from '@supabase/supabase-js';

// This helper must only be imported by server-side code. Never expose the
// service-role key to a browser component or NEXT_PUBLIC_ environment variable.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error('Server-side Supabase secret/service-role configuration is missing.');
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
