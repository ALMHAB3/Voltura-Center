import type { Request, Response, NextFunction } from "express";
import { getSupabaseAdmin } from "../lib/supabase";
import { getSupabaseRequestUser, type SupabaseRequest } from "./supabase-auth";
export type CustomerRequest = SupabaseRequest & { customerId?: string };
export async function requireCustomer(req: CustomerRequest, res: Response, next: NextFunction): Promise<void> {
  const user = await getSupabaseRequestUser(req);
  if (!user) { res.status(401).json({ error: "Sign in to continue." }); return; }
  req.customerId = user.id;
  next();
}
export async function verifiedCustomerEmail(userId: string): Promise<string | null> {
  const { data, error } = await getSupabaseAdmin().auth.admin.getUserById(userId);
  if (error || !data.user.email || !data.user.email_confirmed_at) return null;
  return data.user.email.trim().toLowerCase();
}
