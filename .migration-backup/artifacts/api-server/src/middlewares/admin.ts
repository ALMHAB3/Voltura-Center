import type { Request, Response, NextFunction } from "express";
import { db, adminAccessTable } from "@workspace/db";
import { inArray } from "drizzle-orm";
import { configuredOwner, verifiedEmail, type AccessRole } from "../lib/admin-authorization";
import { getSupabaseRequestUser, type SupabaseRequest } from "./supabase-auth";

export type AdminRequest = SupabaseRequest & { adminIdentity?: { userId: string; email: string; role: AccessRole } };

// Fail closed: registering or signing in never grants store administration.
export async function requireAdmin(req: AdminRequest, res: Response, next: NextFunction): Promise<void> {
  res.set("Cache-Control", "no-store");
  const user = await getSupabaseRequestUser(req);
  if (!user) {
    res.status(401).json({ error: "Sign in to continue." });
    return;
  }
  const owner = configuredOwner(process.env.ADMIN_EMAILS);
  if (!owner) {
    res.status(503).json({ error: "Access is temporarily unavailable." });
    return;
  }
  const email = verifiedEmail(user.email, user.email_confirmed_at);
  const emails = email ? [email] : [];
  if (email === owner) {
    req.adminIdentity = { userId: user.id, email: owner, role: "owner" };
    next();
    return;
  }
  // Fresh lookup on every privileged request: revocation is not session-cached.
  const [grant] = emails.length
    ? await db.select({ email: adminAccessTable.email }).from(adminAccessTable)
      .where(inArray(adminAccessTable.email, emails)).limit(1)
    : [];
  if (!grant) {
    res.status(403).json({ error: "Access denied." });
    return;
  }
  req.adminIdentity = { userId: user.id, email: grant.email, role: "admin" };
  next();
}

export const ownerOnly = (req: AdminRequest, res: Response, next: NextFunction): void => {
  if (req.adminIdentity?.role !== "owner") {
    res.status(403).json({ error: "Access denied." });
    return;
  }
  next();
};