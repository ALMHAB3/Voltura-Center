import { test, expect } from "@playwright/test";

test("public navigation, Arabic-only menu, cart, tracking, and protected admin",async({page,request},info)=>{
  const failures:string[]=[];
  page.on("pageerror",error=>failures.push(error.message));
  let health: Awaited<ReturnType<typeof request.get>> | undefined;
  for (let attempt=0;attempt<20;attempt++) {
    try {
      health=await request.get("/api/healthz",{timeout:1500});
      if(health.ok()) break;
    } catch {}
    await new Promise(resolve=>setTimeout(resolve,500));
  }
  expect(health?.status()).toBe(200);
  const products=await request.get("/api/products?limit=1");
  expect(products.status()).toBe(200);
  expect((await products.json()).items).toBeInstanceOf(Array);
  for(const route of ["/api/categories","/api/brands","/api/tags"]) {
    const response=await request.get(route);
    expect(response.status()).toBe(200);
    expect(await response.json()).toBeInstanceOf(Array);
  }
  expect((await request.get("/api/admin/summary")).status()).toBe(401);
  expect((await request.post("/api/orders",{data:{}})).status()).toBe(400);
  const malformed=await request.post("/api/orders",{data:"{",headers:{"Content-Type":"application/json"}});
  expect(malformed.status()).toBe(400);
  expect((await malformed.json()).code).toBe("invalid_json");
  expect((await request.get("/api/products/not-a-valid-id")).status()).toBe(400);
  const privateLookup=await request.get("/api/orders/track?q=0912345678");
  expect(privateLookup.status()).toBe(400);
  expect((await privateLookup.json()).code).toBe("tracking_id_required");

  await page.goto("/");
  await expect(page.getByTestId("link-logo").first()).toBeVisible();
  const trendingSection=page.getByTestId("section-trending");
  const staffPicksSection=page.getByTestId("section-staff-picks");
  await expect(trendingSection).toBeVisible();
  await expect(staffPicksSection).toBeVisible();
  const featuredSectionOrder=await page.locator('[data-testid="section-trending"],[data-testid="section-staff-picks"]').evaluateAll((sections)=>sections.map((section)=>section.getAttribute("data-testid")));
  expect(featuredSectionOrder).toEqual(["section-trending","section-staff-picks"]);
  await expect(page.locator("html")).toHaveAttribute("dir","rtl");
  await page.screenshot({path:`../../generated-artifacts/playwright/${info.project.name}-home.jpg`});
  await page.getByTestId("button-menu").click();
  await expect(page.getByTestId("link-menu-store")).toBeVisible();
  await expect(page.getByTestId("link-menu-track")).toBeVisible();
  await expect(page.getByTestId("switch-language")).toHaveCount(0);
  await expect(page.getByTestId("link-menu-admin")).toHaveCount(0);
  await page.getByTestId("button-menu-close").click();
  await expect(page.getByTestId("link-footer-admin")).toHaveCount(0);

  await page.goto("/store");
  await expect(page.getByTestId("input-search")).toBeVisible();
  await page.getByTestId("input-search").fill("migration-no-match");
  await expect(page.locator("body")).not.toContainText("Something went wrong");
  await page.screenshot({path:`../../generated-artifacts/playwright/${info.project.name}-store.jpg`});
  await page.goto("/cart");
  await expect(page.getByTestId("state-empty-cart")).toBeVisible();
  await page.goto("/checkout");
  await expect(page.getByTestId("state-empty-checkout")).toBeVisible();
  await page.goto("/track");
  await expect(page.locator("input").first()).toBeVisible();
  await page.locator("input").first().fill("VC-MIGRATION-NOT-FOUND");
  await page.locator("form button[type=submit], form button:not([type])").first().click();
  await expect(page.getByTestId("state-no-order")).toBeVisible();
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/admin\/login/);
  await expect(page.getByTestId("form-admin-login")).toBeVisible();
  expect(failures).toEqual([]);
});

test("product quantity can decrease back to zero",async({page,request},info)=>{
  const response=await request.get("/api/products?limit=10&inStock=true");
  expect(response.status()).toBe(200);
  const product=(await response.json()).items[0];
  test.skip(!product,"No in-stock product is available for the quantity control test.");

  await page.goto(`/product/${product.id}`);
  const mobile=info.project.name==="mobile";
  const quantity=page.getByTestId(mobile?"text-qty-mobile":"text-qty");
  const plus=page.getByTestId(mobile?"button-qty-plus-mobile":"button-qty-plus");
  const minus=page.getByTestId(mobile?"button-qty-minus-mobile":"button-qty-minus");
  const addToCart=page.getByTestId(mobile?"button-add-to-cart-mobile":"button-add-to-cart");
  await expect(quantity).toHaveText("0");
  await plus.click();
  await expect(quantity).toHaveText("1");
  await expect.poll(async()=>page.evaluate(()=>{
    const lines=JSON.parse(localStorage.getItem("voltura-cart")||"[]");
    return lines.find((line:{productId:string})=>line.productId===location.pathname.split("/").pop())?.quantity??0;
  })).toBe(1);
  await minus.click();
  await expect(quantity).toHaveText("0");
  await expect(minus).toBeDisabled();
  await expect.poll(async()=>page.evaluate(()=>{
    const lines=JSON.parse(localStorage.getItem("voltura-cart")||"[]");
    return lines.some((line:{productId:string})=>line.productId===location.pathname.split("/").pop());
  })).toBe(false);
  await expect(addToCart).toBeEnabled();
  if(!mobile) await expect(page.getByTestId("button-buy-now")).toBeDisabled();
  await addToCart.click();
  await expect(quantity).toHaveText("1");
  await addToCart.click();
  await expect(page.getByTestId(`row-cart-${product.id}`)).toBeVisible();
});

test("customer product details show availability without revealing stock quantity",async({page,request})=>{
  const response=await request.get("/api/products?limit=20&inStock=true");
  expect(response.status()).toBe(200);
  const products=(await response.json()).items as Array<{id:string;stock:number}>;
  const product=products.find(item=>item.stock>0&&item.stock<=5);
  test.skip(!product,"No low-stock product is available for the privacy check.");

  await page.goto(`/product/${product!.id}`);
  await expect(page.getByTestId("text-stock")).toHaveText("متوفر");
  await expect(page.getByTestId("text-stock")).not.toContainText(/\d/);
  await expect(page.locator("body")).not.toContainText(`باقي ${product!.stock}`);
});
