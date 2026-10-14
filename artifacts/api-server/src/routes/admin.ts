import { Router, type IRouter } from "express";
import { db, ordersTable, productsTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { GetAdminMeResponse, GetAdminSummaryResponse } from "@workspace/api-zod";
import { requireAdmin, type AdminRequest } from "../middlewares/admin";

const router: IRouter = Router();
router.get("/admin/me", requireAdmin, (req: AdminRequest, res) => {
  res.set("Cache-Control", "no-store");
  res.json(GetAdminMeResponse.parse(req.adminIdentity));
});
router.get("/admin/summary", requireAdmin, async (_req, res): Promise<void> => {
  const [productCounts, orderCounts] = await Promise.all([
    db.select({ productCount: sql<number>`count(*)::int` }).from(productsTable),
    db.select({
      orderCount: sql<number>`count(*)::int`,
      pendingOrderCount: sql<number>`count(*) filter (where status='pending')::int`,
      revenue: sql<number>`coalesce(sum(total_price) filter (where status='delivered'),0)::int`,
      totalCost: sql<number>`coalesce(sum(total_cost) filter (where status='delivered'),0)::int`,
      netProfit: sql<number>`coalesce(sum(profit_amount) filter (where status='delivered'),0)::int`,
    }).from(ordersTable),
  ]);
  res.set("Cache-Control", "no-store");
  res.json(GetAdminSummaryResponse.parse({ ...productCounts[0], ...orderCounts[0], recentOrders: [] }));
});
export default router;