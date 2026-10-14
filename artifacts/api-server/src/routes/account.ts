import { Router, type IRouter, type Request, type Response, type NextFunction } from "express";
import { rateLimit } from "express-rate-limit";
import { eq } from "drizzle-orm";
import { z } from "zod/v4";
import type { User } from "@supabase/supabase-js";
import { db, profilesTable, type ProfileRecord } from "@workspace/db";
import { normalizePhone } from "../lib/phone";
import { queryCustomerOrders } from "../lib/orders";
import { getSupabaseRequestUser } from "../middlewares/supabase-auth";

const router: IRouter = Router();
const accountLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: "draft-8", legacyHeaders: false, message: { code: "rate_limited", error: "Too many requests." } });

type CustomerRequest = Request & { customer?: User };

/** Any signed-in Supabase user. This never grants admin access (see middlewares/admin.ts). */
async function requireCustomer(req: CustomerRequest, res: Response, next: NextFunction): Promise<void> {
  res.set("Cache-Control", "no-store");
  const user = await getSupabaseRequestUser(req).catch(() => null);
  if (!user) { res.status(401).json({ error: "Sign in to continue." }); return; }
  req.customer = user;
  next();
}

const Profile = z.object({
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(24),
  city: z.string().trim().min(2).max(60),
});

const present = (p: ProfileRecord) => ({
  fullName: p.fullName, phone: p.phone, email: p.email, city: p.city,
  complete: p.fullName.length >= 2 && p.phone.length > 0 && p.city.length >= 2,
  createdAt: p.createdAt.toISOString(),
});

/** The sign-up form stores name / phone / city in Supabase user metadata; the first request copies them into `profiles`. */
async function ensureProfile(user: User): Promise<ProfileRecord> {
  const [existing] = await db.select().from(profilesTable).where(eq(profilesTable.id, user.id));
  if (existing) return existing;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const [created] = await db.insert(profilesTable).values({
    id: user.id,
    fullName: str(meta.full_name, 80),
    phone: normalizePhone(str(meta.phone, 24)) ?? "",
    email: (user.email ?? "").toLowerCase(),
    city: str(meta.city, 60),
  }).onConflictDoNothing().returning();
  if (created) return created;
  const [again] = await db.select().from(profilesTable).where(eq(profilesTable.id, user.id));
  return again!;
}

router.get("/account/profile", accountLimit, requireCustomer, async (req: CustomerRequest, res): Promise<void> => {
  res.json(present(await ensureProfile(req.customer!)));
});

router.put("/account/profile", accountLimit, requireCustomer, async (req: CustomerRequest, res): Promise<void> => {
  const parsed = Profile.safeParse(req.body);
  const phone = parsed.success ? normalizePhone(parsed.data.phone) : null;
  if (!parsed.success) { res.status(400).json({ code: "invalid", error: "Please check your details." }); return; }
  if (!phone) { res.status(400).json({ code: "invalid_phone", error: "Enter a valid Libyan mobile number." }); return; }
  const user = req.customer!;
  await ensureProfile(user);
  const [saved] = await db.update(profilesTable)
    .set({ fullName: parsed.data.fullName, phone, city: parsed.data.city, email: (user.email ?? "").toLowerCase() })
    .where(eq(profilesTable.id, user.id)).returning();
  res.json(present(saved!));
});

router.get("/account/orders", accountLimit, requireCustomer, async (req: CustomerRequest, res): Promise<void> => {
  res.json(await queryCustomerOrders(req.customer!.id));
});

export default router;
