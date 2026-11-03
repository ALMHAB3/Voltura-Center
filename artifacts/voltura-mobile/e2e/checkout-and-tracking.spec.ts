import { expect, test, type Page } from '@playwright/test';

const productId = 'mobile-test-headset';
const orderCode = 'VC-MOBILE-TEST-01';
const testProduct = {
  id: productId,
  nameArabic: 'سماعة ألعاب اختبارية',
  nameEnglish: 'Test gaming headset',
  descriptionArabic: 'سماعة للاختبار',
  descriptionEnglish: 'A headset used by isolated mobile checkout tests.',
  slug: 'mobile-test-headset',
  sku: 'MOBILE-TEST-01',
  categoryId: null,
  brandId: null,
  categoryNameArabic: null,
  categoryNameEnglish: null,
  brandName: 'Voltura Test',
  price: 100,
  basePrice: 100,
  discountPercent: 0,
  imageUrl: null,
  imageUrls: [],
  stock: 3,
  trending: true,
  featured: true,
  tags: [],
  createdAt: '2026-01-01T00:00:00.000Z',
};

type MockOptions = {
  orderError?: 'price_changed' | 'insufficient_stock';
  refreshedProduct?: typeof testProduct;
};

async function mockStoreApi(page: Page, options: MockOptions = {}) {
  let currentProduct = { ...testProduct };
  const submittedOrders: Record<string, unknown>[] = [];
  const trackingLookups: string[] = [];

  await page.route('**/api/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();

    if (method === 'GET' && url.pathname === '/api/categories') {
      await route.fulfill({ json: [] });
      return;
    }
    if (method === 'GET' && url.pathname === `/api/products/${productId}`) {
      await route.fulfill({ json: currentProduct });
      return;
    }
    if (method === 'GET' && url.pathname === '/api/products') {
      await route.fulfill({ json: { items: [currentProduct], total: 1 } });
      return;
    }
    if (method === 'POST' && url.pathname === '/api/orders') {
      const body = request.postDataJSON() as Record<string, unknown>;
      submittedOrders.push(body);
      if (options.orderError) {
        if (options.refreshedProduct) currentProduct = { ...options.refreshedProduct };
        await route.fulfill({
          status: 409,
          json: {
            code: options.orderError,
            error: options.orderError === 'price_changed'
              ? 'Prices changed. Review the new total.'
              : 'Some quantities are no longer available.',
          },
        });
        return;
      }
      await route.fulfill({
        status: 201,
        json: {
          orderNumber: orderCode,
          status: 'pending',
          paymentMethod: body.paymentMethod,
          totalPrice: body.expectedTotalPrice,
          createdAt: '2026-01-01T00:00:00.000Z',
          whatsappUrl: null,
        },
      });
      return;
    }
    if (method === 'GET' && url.pathname === '/api/orders/track') {
      const code = url.searchParams.get('q') ?? '';
      trackingLookups.push(code);
      await route.fulfill({
        json: code === orderCode
          ? [{
              orderNumber: orderCode,
              status: 'shipped',
              paymentMethod: 'cash_on_delivery',
              totalPrice: 100,
              createdAt: '2026-01-01T00:00:00.000Z',
              updatedAt: '2026-01-02T00:00:00.000Z',
              items: [{ productName: testProduct.nameArabic, quantity: 1 }],
            }]
          : [],
      });
      return;
    }

    await route.fulfill({ status: 404, json: { error: `Unexpected API request: ${method} ${url.pathname}` } });
  });

  return { submittedOrders, trackingLookups };
}

async function addProductAndOpenCheckout(page: Page) {
  await page.goto('/shop');
  await page.getByTestId(`button-add-${productId}`).click();
  await page.getByRole('tab', { name: /السلة/ }).click();
  await expect(page.getByTestId('button-checkout')).toBeEnabled();
  await page.getByTestId('button-checkout').click();
  await expect(page.getByTestId('input-checkout-name')).toBeVisible();
}

async function completeGuestDetails(page: Page) {
  await page.getByTestId('input-checkout-name').fill('Mobile Test Shopper');
  await page.getByTestId('input-checkout-region').fill('Tripoli');
  await page.getByTestId('input-checkout-address').fill('Al Fatah Street, building 1');
  await page.getByTestId('input-checkout-phone').fill('0912345678');
}

for (const payment of [
  { value: 'cash_on_delivery', label: 'Cash on delivery' },
  { value: 'bank_transfer', label: 'Bank transfer' },
] as const) {
  test(`catalog-to-cart guest checkout succeeds with ${payment.value}`, async ({ page }) => {
    const { submittedOrders } = await mockStoreApi(page);
    await addProductAndOpenCheckout(page);
    await completeGuestDetails(page);
    await page.getByTestId(`payment-${payment.value}`).click();
    await expect(page.getByTestId('button-submit-order')).toBeEnabled();
    await page.getByTestId('button-submit-order').click();

    await expect(page.getByText(orderCode)).toBeVisible();
    await expect(page.getByTestId('button-confirmation-track')).toBeVisible();
    expect(submittedOrders).toHaveLength(1);
    expect(submittedOrders[0]).toMatchObject({
      customerName: 'Mobile Test Shopper',
      region: 'Tripoli',
      deliveryAddress: 'Al Fatah Street, building 1',
      phone: '0912345678',
      paymentMethod: payment.value,
      expectedTotalPrice: 100,
      items: [{ productId, quantity: 1 }],
    });
  });
}

test('a stale price keeps the cart and refreshes its displayed price', async ({ page }) => {
  const refreshedProduct = { ...testProduct, price: 125, basePrice: 125 };
  const { submittedOrders } = await mockStoreApi(page, {
    orderError: 'price_changed',
    refreshedProduct,
  });
  await addProductAndOpenCheckout(page);
  await completeGuestDetails(page);
  await page.getByTestId('payment-cash_on_delivery').click();
  await page.getByTestId('button-submit-order').click();

  await expect(page.getByText(/تغيّرت الأسعار/)).toBeVisible();
  expect(submittedOrders).toHaveLength(1);
  await page.getByTestId('button-edit-cart').click();
  await expect(page.getByTestId(`button-remove-${productId}`)).toBeVisible();
  await expect(page.getByText('125 د.ل').first()).toBeVisible();
  await expect(page.getByTestId('button-checkout')).toBeEnabled();
});

test('an out-of-stock response leaves the item available to remove from the cart', async ({ page }) => {
  const refreshedProduct = { ...testProduct, stock: 0 };
  const { submittedOrders } = await mockStoreApi(page, {
    orderError: 'insufficient_stock',
    refreshedProduct,
  });
  await addProductAndOpenCheckout(page);
  await completeGuestDetails(page);
  await page.getByTestId('payment-cash_on_delivery').click();
  await page.getByTestId('button-submit-order').click();

  await expect(page.getByText(/لم تعد بعض الكميات متاحة/)).toBeVisible();
  expect(submittedOrders).toHaveLength(1);
  await page.getByTestId('button-edit-cart').click();
  await expect(page.getByTestId(`button-remove-${productId}`)).toBeVisible();
  await expect(page.getByTestId('button-checkout')).toBeDisabled();
  await page.getByTestId(`button-remove-${productId}`).click();
  await expect(page.getByText('سلتك فارغة')).toBeVisible();
});

test('private tracking code lookup displays the current order status', async ({ page }) => {
  const { trackingLookups } = await mockStoreApi(page);
  await page.goto('/track');
  await page.getByTestId('input-track-code').fill(orderCode);
  await page.getByTestId('button-track-search').click();

  await expect(page.getByText(orderCode)).toBeVisible();
  await expect(page.getByText('مع شركة التوصيل').first()).toBeVisible();
  expect(trackingLookups).toContain(orderCode);
  expect(trackingLookups).not.toContain('0912345678');
});
