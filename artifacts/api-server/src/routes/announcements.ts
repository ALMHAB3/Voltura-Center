import { Router, type IRouter } from "express";
import {
  CreateAnnouncementBody,
  CreateAnnouncementResponse,
  DeleteAnnouncementParams,
  ListAdminAnnouncementsResponse,
  ListAnnouncementsResponse,
  UpdateAnnouncementBody,
  UpdateAnnouncementParams,
  UpdateAnnouncementResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/admin";
import { StoreError } from "../lib/store-db";
import {
  listAdminAnnouncements,
  listAnnouncements,
  mutateAnnouncement,
} from "../lib/store-announcements";

const router: IRouter = Router();

router.get("/announcements", async (_req, res) => {
  res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
  res.json(ListAnnouncementsResponse.parse(await listAnnouncements()));
});

router.get("/admin/announcements", requireAdmin, async (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(ListAdminAnnouncementsResponse.parse(await listAdminAnnouncements()));
});

router.post("/admin/announcements", requireAdmin, async (req, res) => {
  if (!req.is("application/json")) {
    res.status(415).json({ error: "Use a JSON request." });
    return;
  }
  const parsed = CreateAnnouncementBody.safeParse(req.body);
  if (!parsed.success) throw new StoreError("invalid", "Check the announcement fields.");
  const announcement = await mutateAnnouncement("create", null, {
    ...parsed.data,
    messageEnglish: parsed.data.messageEnglish?.trim() || parsed.data.messageArabic,
  });
  res.status(201).json(CreateAnnouncementResponse.parse(announcement));
});

router.patch("/admin/announcements/:id", requireAdmin, async (req, res) => {
  if (!req.is("application/json")) {
    res.status(415).json({ error: "Use a JSON request." });
    return;
  }
  const params = UpdateAnnouncementParams.safeParse(req.params);
  const parsed = UpdateAnnouncementBody.safeParse(req.body);
  if (!params.success || !parsed.success || !Object.keys(parsed.data).length) {
    throw new StoreError("invalid", "Check the announcement fields.");
  }
  const announcement = await mutateAnnouncement("update", params.data.id, parsed.data);
  res.json(UpdateAnnouncementResponse.parse(announcement));
});

router.delete("/admin/announcements/:id", requireAdmin, async (req, res) => {
  const params = DeleteAnnouncementParams.safeParse(req.params);
  if (!params.success) throw new StoreError("invalid", "Invalid announcement identifier.");
  await mutateAnnouncement("delete", params.data.id, {});
  res.sendStatus(204);
});

export default router;
