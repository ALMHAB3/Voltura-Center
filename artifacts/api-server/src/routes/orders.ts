import { Router, type IRouter } from "express";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { CreateOrderResponse, ListAdminOrdersResponse, TrackOrdersResponse, UpdateOrderDeliveryOutcomeBody, UpdateOrderDeliveryOutcomeResponse, UpdateOrderStatusResponse } from "@workspace/api-zod";
import { requireAdmin } from "../middlewares/admin";
import { numericId, StoreError } from "../lib/store-db";
import { placeStoreOrder, trackStoreOrders, queryStoreOrders, transitionStoreOrder, returnStoreOrderFromCourier, updateDeliveryOutcome, storeOrderWhatsAppUrl } from "../lib/store-orders";

const router:IRouter=Router();
const checkoutLimit=rateLimit({windowMs:3600000,limit:20,standardHeaders:"draft-8",legacyHeaders:false,message:{code:"rate_limited",error:"Too many requests."}});
const trackLimit=rateLimit({windowMs:900000,limit:60,standardHeaders:"draft-8",legacyHeaders:false,message:{code:"rate_limited",error:"Too many requests."}});
export const CheckoutInput=z.object({
  requestId:z.string().uuid(),customerName:z.string().trim().min(2).max(80),region:z.string().trim().min(2).max(60),
  deliveryAddress:z.string().trim().min(5).max(240),
  phone:z.string().trim().min(7).max(24),paymentMethod:z.enum(["cash_on_delivery","bank_transfer"]),
  note:z.string().trim().max(500).optional(),expectedTotalPrice:z.number().finite().nonnegative(),
  items:z.array(z.object({productId:z.string().regex(numericId),quantity:z.number().int().min(1).max(25)})).min(1).max(50),
});
router.post("/orders",checkoutLimit,async(req,res)=>{
  const parsed=CheckoutInput.safeParse(req.body);
  if(!parsed.success) throw new StoreError("invalid","Please check the order details.");
  const order=await placeStoreOrder(parsed.data);
  let whatsappUrl:string|null=null;
  try {
    whatsappUrl=await storeOrderWhatsAppUrl(order.orderNumber);
  } catch(err) {
    req.log.error({err,orderNumber:order.orderNumber},"Order saved, but its WhatsApp link could not be generated.");
  }
  res.set("Cache-Control","no-store").status(201).json(CreateOrderResponse.parse({...order,whatsappUrl}));
});
router.get("/orders/track",trackLimit,async(req,res)=>{
  const q=z.string().trim().min(1).max(80).safeParse(req.query.q);
  if(!q.success) throw new StoreError("invalid_query","Enter a tracking ID or a phone.");
  res.set("Cache-Control","no-store").json(TrackOrdersResponse.parse(await trackStoreOrders(q.data)));
});
router.get("/admin/orders",requireAdmin,async(req,res)=>{
  const parsed=z.object({status:z.enum(["pending","approved","shipped","completed","returned","rejected"]).optional(),
    q:z.string().trim().max(80).optional(),limit:z.coerce.number().int().min(1).max(200).default(100),
    offset:z.coerce.number().int().min(0).default(0)}).safeParse(req.query);
  if(!parsed.success) throw new StoreError("invalid","Invalid order filters.");
  res.set("Cache-Control","no-store").json(ListAdminOrdersResponse.parse(await queryStoreOrders(parsed.data)));
});
router.patch("/admin/orders/:id",requireAdmin,async(req,res)=>{
  const parsed=z.object({status:z.enum(["approved","shipped","completed","returned","rejected"])}).safeParse(req.body);
  if(!numericId.test(String(req.params.id))||!parsed.success) throw new StoreError("invalid","Invalid order status.");
  res.set("Cache-Control","no-store").json(UpdateOrderStatusResponse.parse(await transitionStoreOrder(String(req.params.id),parsed.data.status)));
});
router.patch("/admin/orders/:id/courier-return",requireAdmin,async(req,res)=>{
  if(!numericId.test(String(req.params.id))) throw new StoreError("invalid","Invalid order ID.");
  res.set("Cache-Control","no-store").json(UpdateOrderStatusResponse.parse(
    await returnStoreOrderFromCourier(String(req.params.id)),
  ));
});
router.patch("/admin/orders/:id/delivery-outcome",requireAdmin,async(req,res)=>{
  const parsed=UpdateOrderDeliveryOutcomeBody.safeParse(req.body);
  if(!numericId.test(String(req.params.id))||!parsed.success) throw new StoreError("invalid","Invalid delivery outcome.");
  res.set("Cache-Control","no-store").json(UpdateOrderDeliveryOutcomeResponse.parse(
    await updateDeliveryOutcome(String(req.params.id),parsed.data.outcome),
  ));
});
export default router;
