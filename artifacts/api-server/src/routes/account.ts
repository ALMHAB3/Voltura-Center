import { Router, type IRouter } from "express";
import { desc, eq, inArray } from "drizzle-orm";
import { db, customerProfilesTable, ordersTable, orderItemsTable } from "@workspace/db";
import { GetCustomerProfileResponse, SaveCustomerProfileBody, SaveCustomerProfileResponse, ListCustomerOrdersResponse } from "@workspace/api-zod";
import { requireCustomer, verifiedCustomerEmail, type CustomerRequest } from "../middlewares/customer";
import { normalizePhone } from "../lib/phone";
import { serializeOrder } from "../lib/orders";
const router: IRouter = Router();
router.get("/account/profile", requireCustomer, async (req: CustomerRequest, res): Promise<void> => {
  const email = await verifiedCustomerEmail(req.customerId!);
  const [profile] = await db.select().from(customerProfilesTable).where(eq(customerProfilesTable.userId, req.customerId!));
  res.set("Cache-Control", "no-store").json(GetCustomerProfileResponse.parse({
    name: profile?.name ?? null, email: email ?? "", phone: profile?.phone ?? null, city: profile?.city ?? null,
    complete: !!(email && profile?.name.trim() && profile?.city.trim() && normalizePhone(profile?.phone ?? "")),
  }));
});
router.put("/account/profile", requireCustomer, async (req: CustomerRequest, res): Promise<void> => {
  const parsed = SaveCustomerProfileBody.safeParse(req.body);
  const phone = parsed.success ? normalizePhone(parsed.data.phone) : null;
  if (!parsed.success || !phone || parsed.data.name.trim().length < 2 || parsed.data.city.trim().length < 2) { res.status(400).json({ error: "Enter your name, city and a valid Libyan phone number." }); return; }
  const email = await verifiedCustomerEmail(req.customerId!);
  if (!email) { res.status(403).json({ error: "Verify your account email before completing your profile." }); return; }
  const data = { userId: req.customerId!, name: parsed.data.name.trim(), phone, city: parsed.data.city.trim(), email };
  const [profile] = await db.insert(customerProfilesTable).values(data).onConflictDoUpdate({ target: customerProfilesTable.userId, set: data }).returning();
  res.set("Cache-Control", "no-store").json(SaveCustomerProfileResponse.parse({ ...profile, complete: true }));
});
router.get("/account/orders", requireCustomer, async (req: CustomerRequest, res): Promise<void> => {
  const orders = await db.select().from(ordersTable).where(eq(ordersTable.userId, req.customerId!)).orderBy(desc(ordersTable.createdAt)).limit(100);
  const items = orders.length ? await db.select().from(orderItemsTable).where(inArray(orderItemsTable.orderId, orders.map(order => order.id))) : [];
  res.set("Cache-Control", "no-store").json(ListCustomerOrdersResponse.parse(orders.map(order => serializeOrder(order, items.filter(item => item.orderId === order.id)))));
});
export default router;
