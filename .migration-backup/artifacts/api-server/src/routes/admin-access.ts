import { Router, type IRouter } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod/v4";
import { db, adminAccessTable } from "@workspace/db";
import { asc, eq } from "drizzle-orm";
import {
  GrantAdminAccessBody, GrantAdminAccessResponse, GetAdminAccessResponse,
} from "@workspace/api-zod";
import { requireAdmin, ownerOnly, type AdminRequest } from "../middlewares/admin";

const router: IRouter = Router();
const changeLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: "draft-8", legacyHeaders: false });
const normalizedEmail = z.string().trim().toLowerCase().max(254).email();

router.get("/admin/access", requireAdmin, ownerOnly, async (req: AdminRequest, res) => {
  const grants = await db.select().from(adminAccessTable).orderBy(asc(adminAccessTable.createdAt));
  res.set("Cache-Control", "no-store");
  res.json(GetAdminAccessResponse.parse({
    ownerEmail: req.adminIdentity!.email,
    grants: grants.filter(grant => grant.email !== req.adminIdentity!.email)
      .map(grant => ({ email: grant.email, createdAt: grant.createdAt.toISOString() })),
  }));
});

router.post("/admin/access", requireAdmin, ownerOnly, changeLimit, async (req: AdminRequest, res) => {
  // Reject simple cross-origin HTML form submissions. Generated clients use JSON.
  if (!req.is("application/json")) {
    res.status(415).json({ error: "Use a JSON request." }); return;
  }
  const email = normalizedEmail.safeParse(req.body?.email);
  if (!email.success || !GrantAdminAccessBody.safeParse({ email: email.data }).success) {
    res.status(400).json({ error: "Enter a valid email address." }); return;
  }
  if (email.data === req.adminIdentity!.email) {
    res.status(409).json({ error: "The owner already has permanent access." }); return;
  }
  const [grant] = await db.insert(adminAccessTable)
    .values({ email: email.data, grantedBy: req.adminIdentity!.userId })
    .onConflictDoNothing().returning();
  const saved = grant ?? (await db.select().from(adminAccessTable).where(eq(adminAccessTable.email, email.data)))[0];
  if (!saved) { res.status(409).json({ error: "Access changed concurrently. Please retry." }); return; }
  res.set("Cache-Control", "no-store");
  res.json(GrantAdminAccessResponse.parse({ email: saved.email, createdAt: saved.createdAt.toISOString() }));
});

router.delete("/admin/access/:email", requireAdmin, ownerOnly, changeLimit, async (req: AdminRequest, res) => {
  const email = normalizedEmail.safeParse(req.params.email);
  if (!email.success) { res.status(400).json({ error: "Enter a valid email address." }); return; }
  if (email.data === req.adminIdentity!.email) {
    res.status(409).json({ error: "The owner's access cannot be revoked." }); return;
  }
  await db.delete(adminAccessTable).where(eq(adminAccessTable.email, email.data));
  res.set("Cache-Control", "no-store").status(204).send();
});

export default router;
