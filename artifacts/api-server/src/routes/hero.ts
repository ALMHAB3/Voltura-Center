import { Router, type IRouter } from "express";
import {
  CreateHeroSlideBody,
  CreateHeroSlideResponse,
  DeleteHeroSlideParams,
  ListAdminHeroSlidesResponse,
  ListHeroSlidesResponse,
  UpdateHeroSlideBody,
  UpdateHeroSlideParams,
  UpdateHeroSlideResponse,
} from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/admin";
import { StoreError } from "../lib/store-db";
import { listHeroSlides, mutateHeroSlide } from "../lib/store-hero";

const router: IRouter = Router();

router.get("/hero-slides", async (_req, res) => {
  res.set("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
  res.json(ListHeroSlidesResponse.parse(await listHeroSlides({ activeOnly: true })));
});

router.get("/admin/hero-slides", requireAdmin, async (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json(ListAdminHeroSlidesResponse.parse(await listHeroSlides({ activeOnly: false })));
});

router.post("/admin/hero-slides", requireAdmin, async (req, res) => {
  if (!req.is("application/json")) {
    res.status(415).json({ error: "Use a JSON request." });
    return;
  }
  const parsed = CreateHeroSlideBody.safeParse(req.body);
  if (!parsed.success) throw new StoreError("invalid", "Check the hero slide fields.");
  const slide = await mutateHeroSlide("create", null, parsed.data);
  res.status(201).json(CreateHeroSlideResponse.parse(slide));
});

router.patch("/admin/hero-slides/:id", requireAdmin, async (req, res) => {
  if (!req.is("application/json")) {
    res.status(415).json({ error: "Use a JSON request." });
    return;
  }
  const params = UpdateHeroSlideParams.safeParse(req.params);
  const parsed = UpdateHeroSlideBody.safeParse(req.body);
  if (!params.success || !parsed.success || !Object.keys(parsed.data).length) {
    throw new StoreError("invalid", "Check the hero slide fields.");
  }
  const slide = await mutateHeroSlide("update", params.data.id, parsed.data);
  res.json(UpdateHeroSlideResponse.parse(slide));
});

router.delete("/admin/hero-slides/:id", requireAdmin, async (req, res) => {
  const params = DeleteHeroSlideParams.safeParse(req.params);
  if (!params.success) throw new StoreError("invalid", "Invalid hero slide identifier.");
  await mutateHeroSlide("delete", params.data.id, {});
  res.sendStatus(204);
});

export default router;
