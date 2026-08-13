import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    'Missing VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Copy frontend/.env.example to .env and fill them in.'
  );
}

// Main client — persists the signed-in admin's session (mosque admin or
// super admin). Used for everything except the super-admin "create a new
// mosque admin login" flow.
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// A separate, non-persisting client for signing up *other* users. The
// frontend never has a service-role key (that's only safe server-side), so
// creating a new mosque admin's login has to go through Supabase Auth's
// public sign-up call — but calling that on the main client would swap out
// the currently logged-in super admin's session for the new user's. This
// isolated client keeps that call from touching the super admin's session.
export const supabaseAdminClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
