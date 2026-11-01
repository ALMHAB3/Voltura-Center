import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';

let adminClient: SupabaseClient | undefined;

export function getSupabaseAdmin(): SupabaseClient {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serverKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SECRET_KEY;
  if (!url || !serverKey) {
    throw new Error('Supabase URL and a server-only Supabase secret key must be configured.');
  }
  adminClient ??= createClient(url, serverKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return adminClient;
}

export async function verifySupabaseAccessToken(token: string): Promise<User | null> {
  try {
    const { data, error } = await getSupabaseAdmin().auth.getUser(token);
    return error ? null : data.user;
  } catch {
    return null;
  }
}