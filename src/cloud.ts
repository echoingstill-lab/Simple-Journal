import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
// Bound signup requests without cutting off longer journal transfers.
const fetchWithSignupTimeout: typeof fetch = async (input, init) => {
  const target = input instanceof Request ? input.url : String(input);
  if (!target.startsWith(url + '/auth/v1/signup')) return fetch(input, init);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};
export const cloud = url && key ? createClient(url, key, { global: { fetch: fetchWithSignupTimeout } }) : null;
export const verificationClient = () => createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
export type Account = { uid: string; email?: string | null; displayName?: string | null };
