import type { Request } from 'express';
import type { User } from '@supabase/supabase-js';
import { verifySupabaseAccessToken } from '../lib/supabase';

export type SupabaseRequest = Request & { supabaseUser?: User };

export async function getSupabaseRequestUser(req: Request): Promise<User | null> {
  const authorization = req.get('authorization') || '';
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match) return null;
  return verifySupabaseAccessToken(match[1]!);
}