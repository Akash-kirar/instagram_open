import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY;

if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are required.');

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const publicDb = createClient(url, key, options);

export function dbForToken(token) {
  return createClient(url, key, {
    ...options,
    global: token ? { headers: { Authorization: `Bearer ${token}` } } : {},
  });
}
