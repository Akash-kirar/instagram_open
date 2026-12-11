import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

const fallbackAuth = {
  getSession: async () => ({ data: { session: null } }),
  onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
  signInWithPassword: async () => ({
    data: { session: null },
    error: { message: 'Authentication is not configured in this environment.' },
  }),
  signUp: async () => ({
    data: { session: null },
    error: { message: 'Authentication is not configured in this environment.' },
  }),
  resend: async () => ({ error: { message: 'Authentication is not configured.' } }),
  resetPasswordForEmail: async () => ({
    error: { message: 'Authentication is not configured.' },
  }),
  updateUser: async () => ({
    error: { message: 'Authentication is not configured.' },
  }),
  signOut: async () => ({ error: null }),
};

export const supabase =
  url && key ? createClient(url, key) : { auth: fallbackAuth };
