import { test, expect } from "@playwright/test";

test("public navigation, language, empty catalog/cart, tracking, and protected admin",async({page,request},info)=>{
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
  await expect(page.getByTestId("button-lang-en")).toBeVisible();
  await page.getByTestId("button-lang-en").click();
  await expect(page.locator("html")).toHaveAttribute("dir","ltr");
  await page.getByTestId("button-menu-close").click();

  await page.goto("/store");
  await expect(page.getByTestId("input-search")).toBeVisible();
  await page.getByTestId("input-search").fill("migration-no-match");
  await expect(page.locator("body")).not.toContainText("Something went wrong");
  await page.screenshot({path:`../../generated-artifacts/playwright/${info.project.name}-store.jpg`});
  await page.goto("/cart");
  await expect(page.locator("body")).toContainText(/empty/i);
  await page.goto("/checkout");
  await expect(page.locator("body")).toContainText(/empty/i);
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

test("product quantity can decrease back to zero",async({page,request})=>{
  const response=await request.get("/api/products?limit=10&inStock=true");
  expect(response.status()).toBe(200);
  const product=(await response.json()).items[0];
  test.skip(!product,"No in-stock product is available for the quantity control test.");

  await page.goto(`/product/${product.id}`);
  await expect(page.getByTestId("text-qty")).toHaveText("0");
  await page.getByTestId("button-qty-plus").click();
  await expect(page.getByTestId("text-qty")).toHaveText("1");
  await expect.poll(async()=>page.evaluate(()=>{
    const lines=JSON.parse(localStorage.getItem("voltura-cart")||"[]");
    return lines.find((line:{productId:string})=>line.productId===location.pathname.split("/").pop())?.quantity??0;
  })).toBe(1);
  await page.getByTestId("button-qty-minus").click();
  await expect(page.getByTestId("text-qty")).toHaveText("0");
  await expect(page.getByTestId("button-qty-minus")).toBeDisabled();
  await expect.poll(async()=>page.evaluate(()=>{
    const lines=JSON.parse(localStorage.getItem("voltura-cart")||"[]");
    return lines.some((line:{productId:string})=>line.productId===location.pathname.split("/").pop());
  })).toBe(false);
  await expect(page.getByTestId("button-add-to-cart")).toBeEnabled();
  await expect(page.getByTestId("button-buy-now")).toBeDisabled();
  await page.getByTestId("button-add-to-cart").click();
  await expect(page.getByTestId("text-qty")).toHaveText("1");
  await page.getByTestId("button-add-to-cart").click();
  await expect(page.getByTestId(`row-cart-${product.id}`)).toBeVisible();
});
