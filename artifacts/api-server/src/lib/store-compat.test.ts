import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import { removeProduct, saveProduct, storeProduct, storeProducts } from "./store-catalog";
import { placeStoreOrder, transitionStoreOrder, returnStoreOrderFromCourier, updateDeliveryOutcome, queryStoreOrders, orderFingerprint, trackStoreOrders, storeOrderWhatsAppUrl } from "./store-orders";
import { numericId } from "./store-db";
import { CreateOrderResponse, ListAdminOrdersResponse, TrackOrdersResponse } from "@workspace/api-zod";

test("numeric identifiers and canonical checkout fingerprints",()=>{
  assert.ok(numericId.test("123"));
  assert.ok(!numericId.test("1 OR 1=1"));
  assert.ok(!numericId.test("0"));
  const order={phone:"0912345678",customerName:"Test",region:"Tripoli",deliveryAddress:"Al Fatah Street",paymentMethod:"cash_on_delivery",expectedTotalPrice:20,
    items:[{productId:"2",quantity:1},{productId:"1",quantity:1}]};
  assert.equal(orderFingerprint(order),orderFingerprint({...order,items:[...order.items].reverse()}));
});

test("existing database adapter: catalog, stock, guest checkout, replay, lifecycle; always rolled back",async(t)=>{
  const client=await pool.connect();
  const token=randomUUID().replace(/-/g,"");
  await client.query("BEGIN");
  try {
    // Test-only exchange rate; the entire transaction is rolled back.
    await client.query(`UPDATE public.settings SET value='7.25'::jsonb WHERE key='usd_lyd_rate'`);
    const category=(await client.query(`INSERT INTO public.categories(slug,name_ar,name_en)
      VALUES($1,'اختبار','Migration test') RETURNING id::text`,[`migration-test-${token}`])).rows[0];
    const {rows:[pricing]}=await client.query(`SELECT public.usd_cents_to_lyd(1000,public.fx_rate(),public.price_step()) AS price`);
    const price=Number(pricing.price);
    const product=await saveProduct(null,{nameArabic:"منتج تجريبي",nameEnglish:"Migration transaction test",slug:`migration-${token}`,
      sku:`MIG-${token}`,categoryId:category.id,brandId:null,descriptionArabic:"",descriptionEnglish:"",price,stock:5,trending:true,featured:true,tags:[]},client);
    await t.test("catalog selection uses real numeric IDs, prices and availability",async()=>{
      assert.ok(numericId.test(product.id));
      assert.equal(product.price,price);
      assert.equal(product.stock,5);
      assert.equal((await storeProduct(product.id,client)).sku,`MIG-${token}`);
      const matches=await storeProducts({productIds:[product.id],limit:10,offset:0,inStock:true,trending:true},client);
      assert.equal(matches.items.length,1);
    });
    await t.test("price filters include variants with a computed LYD price",async()=>{
      const changed=await client.query("UPDATE public.product_variants SET price_lyd=NULL WHERE product_id=$1 RETURNING price_lyd",[product.id]);
      assert.equal(changed.rows[0].price_lyd,null);
      const matches=await storeProducts({productIds:[product.id],minPrice:price,maxPrice:price,limit:10,offset:0},client);
      assert.equal(matches.items.length,1);
      assert.equal(matches.items[0].price,price);
      await client.query("UPDATE public.product_variants SET price_lyd=$2 WHERE product_id=$1",[product.id,price]);
    });
    await t.test("discounted prices round up to the next 5 LYD and checkout charges the shown price",async()=>{
      const discounted=await saveProduct(null,{nameArabic:"منتج خصم",nameEnglish:"Rounding test",slug:`rounding-${token}`,
        sku:`RND-${token}`,categoryId:category.id,brandId:null,descriptionArabic:"",descriptionEnglish:"",price:350,stock:3,
        trending:false,featured:false,tags:[],discountPercent:11},client);
      const shown=await storeProduct(discounted.id,client);
      assert.equal(shown.basePrice,350);
      assert.equal(shown.price,315);
      const order=await placeStoreOrder({requestId:randomUUID(),customerName:"Rounding Test",region:"Tripoli",
        deliveryAddress:"Al Fatah Street, building 12",phone:"0912345678",paymentMethod:"cash_on_delivery",
        expectedTotalPrice:315,items:[{productId:discounted.id,quantity:1}]},client);
      assert.equal(order.totalPrice,315);
    });
    await t.test("admin image edits preserve gallery records and avoid duplicates",async()=>{
      const image="https://example.invalid/migration-primary.jpg";
      await saveProduct(product.id,{imageUrl:image},client);
      await client.query(`INSERT INTO public.product_images(product_id,storage_path,sort_order)
        VALUES($1,'https://example.invalid/migration-gallery.jpg',2)`,[product.id]);
      const {rows:[beforeRepeat]}=await client.query("SELECT count(*)::int AS n FROM public.product_images WHERE product_id=$1",[product.id]);
      await saveProduct(product.id,{imageUrl:image},client);
      await saveProduct(product.id,{imageUrl:null},client);
      assert.equal((await storeProduct(product.id,client)).imageUrl,null);
      const {rows:[count]}=await client.query("SELECT count(*)::int AS n FROM public.product_images WHERE product_id=$1",[product.id]);
      assert.equal(count.n,beforeRepeat.n);
      await saveProduct(product.id,{imageUrl:image},client);
      assert.equal((await storeProduct(product.id,client)).imageUrl,image);
      const {rows:[restored]}=await client.query("SELECT count(*)::int AS n FROM public.product_images WHERE product_id=$1",[product.id]);
      assert.equal(restored.n,beforeRepeat.n);
    });
    await t.test("admin stock edits preserve reservations",async()=>{
      await client.query("UPDATE public.product_variants SET reserved=2 WHERE product_id=$1",[product.id]);
      assert.equal((await storeProduct(product.id,client)).stock,3);
      await saveProduct(product.id,{stock:2},client);
      const {rows:[variant]}=await client.query("SELECT stock,reserved FROM public.product_variants WHERE product_id=$1",[product.id]);
      assert.deepEqual(variant,{stock:4,reserved:2});
      await client.query("UPDATE public.product_variants SET stock=5,reserved=0 WHERE product_id=$1",[product.id]);
    });
    const request={requestId:randomUUID(),customerName:"Migration Test",region:"Tripoli",deliveryAddress:"Al Fatah Street, building 12",
      phone:"0912345678",
      paymentMethod:"cash_on_delivery",expectedTotalPrice:price*2,items:[{productId:product.id,quantity:2}]};
    let placed:any;
    await t.test("invalid prices and stock do not create orders",async()=>{
      await assert.rejects(placeStoreOrder({...request,requestId:randomUUID(),expectedTotalPrice:0},client),{code:"price_changed"});
      await assert.rejects(placeStoreOrder({...request,requestId:randomUUID(),items:[{productId:product.id,quantity:6}]},client),{code:"insufficient_stock"});
    });
    await t.test("guest checkout snapshots prices and decrements available stock",async()=>{
      placed=await placeStoreOrder(request,client);
      const whatsappUrl=await storeOrderWhatsAppUrl(placed.orderNumber,client);
      CreateOrderResponse.parse({...placed,whatsappUrl});
      assert.equal(placed.paymentMethod,"cash_on_delivery");
      assert.equal(placed.totalPrice,price*2);
      assert.equal((await storeProduct(product.id,client)).stock,3);
      assert.ok(whatsappUrl);
      const message=decodeURIComponent(new URL(whatsappUrl).searchParams.get("text")!);
      assert.match(message,new RegExp(placed.orderNumber));
      assert.match(message,/Migration Test/);
      assert.match(message,/218912345678/);
      assert.match(message,/Tripoli/);
      assert.match(message,/Al Fatah Street, building 12/);
      assert.match(message,/منتج تجريبي/);
      assert.match(message,/× 2/);
      assert.match(message,new RegExp(`${price}`));
      assert.match(message,new RegExp(`${price*2}`));
    });
    await t.test("tracking and admin order APIs match their generated contracts",async()=>{
      const tracked=await trackStoreOrders(placed.orderNumber,client);
      assert.equal(TrackOrdersResponse.parse(tracked).length,1);
      await assert.rejects(trackStoreOrders(request.phone,client),{code:"tracking_id_required"});
      const adminOrders=await queryStoreOrders({q:placed.orderNumber,limit:10,offset:0},client);
      assert.equal(ListAdminOrdersResponse.parse(adminOrders).items.length,1);
    });
    await t.test("existing card-payment orders can be tracked and listed safely",async()=>{
      await client.query("UPDATE public.orders SET payment_method='stripe' WHERE order_number=$1",[placed.orderNumber]);
      const tracked=TrackOrdersResponse.parse(await trackStoreOrders(placed.orderNumber,client));
      assert.equal(tracked[0].paymentMethod,"stripe");
      const listed=ListAdminOrdersResponse.parse(await queryStoreOrders({q:placed.orderNumber,limit:10,offset:0},client));
      assert.equal(listed.items[0].paymentMethod,"stripe");
      await client.query("UPDATE public.orders SET payment_method='cod' WHERE order_number=$1",[placed.orderNumber]);
    });
    await t.test("idempotent retries do not charge stock twice or accept changed requests",async()=>{
      assert.deepEqual(await placeStoreOrder(request,client),placed);
      assert.equal((await storeProduct(product.id,client)).stock,3);
      await assert.rejects(placeStoreOrder({...request,customerName:"Different"},client),{code:"request_reused"});
    });
    await t.test("database status rules and one-time refund restocking remain intact",async()=>{
      const order=(await queryStoreOrders({q:placed.orderNumber,limit:10,offset:0},client)).items[0];
      assert.ok(order);
      assert.equal(order.items[0].unitPrice,price);
      await transitionStoreOrder(order.id,"approved",client);
      await transitionStoreOrder(order.id,"shipped",client);
      await assert.rejects(transitionStoreOrder(order.id,"returned",client),{code:"courier_return_action_required"});
      await assert.rejects(returnStoreOrderFromCourier(order.id,client),{code:"delivery_not_returned"});
      await assert.rejects(transitionStoreOrder(order.id,"completed",client),{code:"delivery_confirmation_required"});
      await assert.rejects(transitionStoreOrder(order.id,"returned",client),{code:"courier_return_action_required"});
      const notReceived=await updateDeliveryOutcome(order.id,"not_received",client);
      assert.equal(notReceived.status,"shipped");
      assert.equal(notReceived.deliveryOutcome,"not_received");
      assert.equal(notReceived.deliveryAttempts.length,1);
      assert.equal(notReceived.deliveryAttempts[0].outcome,"not_received");
      assert.ok(Number.isFinite(Date.parse(notReceived.deliveryAttempts[0].recordedAt)));
      assert.equal((await storeProduct(product.id,client)).stock,3);
      await assert.rejects(transitionStoreOrder(order.id,"completed",client),{code:"delivery_confirmation_required"});
      const received=await updateDeliveryOutcome(order.id,"received",client);
      assert.equal(received.status,"completed");
      assert.equal(received.deliveryOutcome,"received");
      assert.deepEqual(received.deliveryAttempts.map((attempt:any)=>attempt.outcome),["not_received","received"]);
      const repeated=await updateDeliveryOutcome(order.id,"received",client);
      assert.equal(repeated.status,"completed");
      assert.deepEqual(repeated.deliveryAttempts,received.deliveryAttempts);
      assert.equal((await transitionStoreOrder(order.id,"returned",client))!.status,"returned");
      assert.equal((await storeProduct(product.id,client)).stock,5);
      await transitionStoreOrder(order.id,"returned",client);
      assert.equal((await storeProduct(product.id,client)).stock,5);
    });
    await t.test("legacy delivery metadata appears as a timestamped attempt and is preserved on retry",async()=>{
      const legacyOrder=await placeStoreOrder({...request,requestId:randomUUID(),expectedTotalPrice:price,
        items:[{productId:product.id,quantity:1}]},client);
      const adminOrder=(await queryStoreOrders({q:legacyOrder.orderNumber,limit:10,offset:0},client)).items[0];
      await transitionStoreOrder(adminOrder.id,"approved",client);
      await transitionStoreOrder(adminOrder.id,"shipped",client);
      const legacyAt="2026-01-02T03:04:05.000Z";
      await client.query("INSERT INTO public.settings(key,value) VALUES($1,$2::jsonb)",
        [`voltura.web.delivery.${adminOrder.id}`,JSON.stringify({outcome:"not_received",updatedAt:legacyAt})]);
      const legacyRead=(await queryStoreOrders({q:legacyOrder.orderNumber,limit:10,offset:0},client)).items[0];
      assert.deepEqual(legacyRead.deliveryAttempts,[{outcome:"not_received",recordedAt:legacyAt}]);
      const retried=await updateDeliveryOutcome(adminOrder.id,"not_received",client);
      assert.deepEqual(retried.deliveryAttempts.map((attempt:any)=>attempt.outcome),["not_received","not_received"]);
      assert.equal(retried.deliveryAttempts[0].recordedAt,legacyAt);
      await assert.rejects(transitionStoreOrder(adminOrder.id,"returned",client),{code:"courier_return_action_required"});
      await returnStoreOrderFromCourier(adminOrder.id,client);
      assert.equal((await storeProduct(product.id,client)).stock,5);
    });
    await t.test("pending rejection and failed-delivery return restore stock exactly once",async()=>{
      const order=await placeStoreOrder({...request,requestId:randomUUID(),expectedTotalPrice:price,
        items:[{productId:product.id,quantity:1}]},client);
      const adminOrder=(await queryStoreOrders({q:order.orderNumber,limit:10,offset:0},client)).items[0];
      assert.ok(adminOrder);
      assert.equal((await storeProduct(product.id,client)).stock,4);
      await transitionStoreOrder(adminOrder.id,"rejected",client);
      assert.equal((await queryStoreOrders({status:"rejected",q:order.orderNumber,limit:10,offset:0},client)).items[0].status,"rejected");
      assert.equal((await storeProduct(product.id,client)).stock,5);
      await transitionStoreOrder(adminOrder.id,"rejected",client);
      assert.equal((await storeProduct(product.id,client)).stock,5);

      const courierOrder=await placeStoreOrder({...request,requestId:randomUUID(),expectedTotalPrice:price,
        items:[{productId:product.id,quantity:1}]},client);
      const courierAdminOrder=(await queryStoreOrders({q:courierOrder.orderNumber,limit:10,offset:0},client)).items[0];
      assert.ok(courierAdminOrder);
      await transitionStoreOrder(courierAdminOrder.id,"approved",client);
      await transitionStoreOrder(courierAdminOrder.id,"shipped",client);
      await assert.rejects(transitionStoreOrder(courierAdminOrder.id,"returned",client),{code:"courier_return_action_required"});
      await assert.rejects(returnStoreOrderFromCourier(courierAdminOrder.id,client),{code:"delivery_not_returned"});
      await updateDeliveryOutcome(courierAdminOrder.id,"not_received",client);
      assert.equal((await storeProduct(product.id,client)).stock,4);
      await assert.rejects(transitionStoreOrder(courierAdminOrder.id,"returned",client),{code:"courier_return_action_required"});
      assert.equal((await storeProduct(product.id,client)).stock,4);
      const allowedReturn=await client.query(`SELECT 1 FROM public.order_status_transitions
        WHERE from_status='shipped' AND to_status='refunded'`);
      assert.equal(allowedReturn.rowCount,1,"Apply supabase/03-order-return-transition.sql before enabling courier returns.");
      const returned=await returnStoreOrderFromCourier(courierAdminOrder.id,client);
      assert.ok(returned);
      assert.equal(returned.status,"returned");
      assert.equal((await storeProduct(product.id,client)).stock,5);
      await returnStoreOrderFromCourier(courierAdminOrder.id,client);
      assert.equal((await storeProduct(product.id,client)).stock,5);
    });
    await t.test("bank-transfer checkout remains available",async()=>{
      const bank=await placeStoreOrder({...request,requestId:randomUUID(),paymentMethod:"bank_transfer",
        expectedTotalPrice:price,items:[{productId:product.id,quantity:1}]},client);
      assert.equal(bank.paymentMethod,"bank_transfer");
      assert.equal(bank.totalPrice,price);
      assert.equal((await storeProduct(product.id,client)).stock,4);
    });
    await t.test("removing a product hides it from the catalog and preserves existing orders",async()=>{
      await removeProduct(product.id,client);
      assert.equal((await storeProducts({productIds:[product.id],limit:10,offset:0},client)).total,0);
      assert.equal(await storeProduct(product.id,client),null);
      const history=await queryStoreOrders({q:placed.orderNumber,limit:10,offset:0},client);
      assert.equal(history.items.length,1);
      assert.equal(history.items[0].status,"returned");
      await assert.rejects(removeProduct(product.id,client),{code:"not_found"});
    });
  } finally {
    await client.query("ROLLBACK");
    client.release();
    await pool.end();
  }
});
