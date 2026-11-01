import { Router, type IRouter } from "express";
import { pool } from "@workspace/db";
import { GetAdminMeResponse, GetAdminSummaryResponse } from "@workspace/api-zod";
import { requireAdmin, type AdminRequest } from "../middlewares/admin";

const router: IRouter = Router();
router.get("/admin/me", requireAdmin, (req: AdminRequest, res) => {
  res.set("Cache-Control", "no-store");
  res.json(GetAdminMeResponse.parse(req.adminIdentity));
});
router.get("/admin/summary", requireAdmin, async (_req, res): Promise<void> => {
  const [productCounts, orderCounts] = await Promise.all([
    pool.query('SELECT count(*)::int AS "productCount" FROM public.products WHERE is_active'),
    pool.query(`SELECT count(*)::int AS "orderCount",
      count(*) filter(where status='pending')::int AS "pendingOrderCount",
      coalesce(sum(total_lyd) filter(where status='delivered'),0)::numeric AS revenue FROM public.orders`),
  ]);
  res.set("Cache-Control", "no-store");
  res.json(GetAdminSummaryResponse.parse({ ...productCounts.rows[0], ...orderCounts.rows[0], revenue:Number(orderCounts.rows[0].revenue), recentOrders: [] }));
});
export default router;