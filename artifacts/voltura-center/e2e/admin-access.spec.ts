import { test, expect, type Page } from "@playwright/test";

const ownerEmail = process.env.VOLTURA_E2E_OWNER_EMAIL;
const ownerPassword = process.env.VOLTURA_E2E_OWNER_PASSWORD;
const delegateEmail = process.env.VOLTURA_E2E_DELEGATE_EMAIL;
const delegatePassword = process.env.VOLTURA_E2E_DELEGATE_PASSWORD;

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/login");
  await page.getByTestId("input-admin-email").fill(email);
  await page.getByTestId("input-admin-password").fill(password);
  await page.getByTestId("button-admin-login").click();
  await expect(page).toHaveURL(/\/admin$/, { timeout: 30_000 });
  await expect(page.getByTestId("stat-products")).toBeVisible();
}

test("owner can open every admin section and its create forms without saving", async ({ page }) => {
  test.skip(!ownerEmail || !ownerPassword, "Owner E2E credentials are not configured.");
  await signIn(page, ownerEmail!, ownerPassword!);

  const sections = [
    { path: "/admin/orders", ready: "status-orders-live" },
    { path: "/admin/products", ready: "button-add-product" },
    { path: "/admin/categories", ready: "button-add-new" },
    { path: "/admin/brands", ready: "button-add-new" },
    { path: "/admin/tags", ready: "button-add-new" },
    { path: "/admin/announcements", ready: "button-add-announcement" },
    { path: "/admin/access", ready: "text-access-explain" },
  ];

  for (const section of sections) {
    await page.goto(section.path);
    await expect(page.getByTestId(section.ready)).toBeVisible();
    await expect(page.getByTestId("form-admin-login")).toHaveCount(0);
  }

  await page.goto("/admin/products");
  await page.getByTestId("button-add-product").click();
  await expect(page.getByTestId("input-nameArabic")).toBeVisible();
  await page.getByTestId("button-modal-close").click();

  for (const path of ["/admin/categories", "/admin/brands", "/admin/tags"]) {
    await page.goto(path);
    await page.getByTestId("button-add-new").click();
    await expect(page.getByTestId("button-save")).toBeVisible();
    await page.getByTestId("button-modal-close").click();
  }

  await page.goto("/admin/announcements");
  await page.getByTestId("button-add-announcement").click();
  await expect(page.getByTestId("input-announcement-arabic")).toBeVisible();
  await page.getByTestId("button-modal-close").click();
});

test("delegate can use store administration but cannot open owner access controls", async ({ page }) => {
  test.skip(!delegateEmail || !delegatePassword, "Delegate E2E credentials are not configured.");
  await signIn(page, delegateEmail!, delegatePassword!);
  await expect(page.getByTestId("link-admin-access")).toHaveCount(0);

  for (const section of ["orders", "products", "categories", "brands", "tags", "announcements"]) {
    await page.goto(`/admin/${section}`);
    await expect(page.getByTestId(`link-admin-${section}`)).toBeVisible();
    await expect(page.getByTestId("form-admin-login")).toHaveCount(0);
  }

  await page.goto("/admin/access");
  await expect(page).toHaveURL(/\/admin$/, { timeout: 15_000 });
  await expect(page.getByTestId("text-access-explain")).toHaveCount(0);
});
