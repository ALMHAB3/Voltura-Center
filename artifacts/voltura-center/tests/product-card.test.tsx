import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Product } from '@workspace/api-client-react';
import { LangProvider } from '../src/lib/i18n';
import { CartProvider } from '../src/lib/cart';
import { ProductCard } from '../src/components/product-card';
import { productBadges } from '../src/lib/product-badges';

vi.mock('@workspace/api-client-react', () => ({ customFetch: vi.fn() }));

const product = (over: Partial<Product> = {}): Product => ({
  id: '42', nameArabic: 'سماعة', nameEnglish: 'HyperX Cloud', descriptionArabic: '', descriptionEnglish: '',
  slug: 'cloud', sku: 'HX', categoryId: '1', brandId: '2', categoryNameArabic: 'سماعات', categoryNameEnglish: 'Headsets',
  brandName: 'HyperX', price: 315, basePrice: 350, discountPercent: 11, imageUrl: null, imageUrls: [], stock: 10,
  trending: false, featured: false, tags: [], createdAt: new Date(), ...over,
});

const renderCard = (p: Product) =>
  render(<LangProvider><CartProvider><ProductCard p={p} /></CartProvider></LangProvider>);

describe('productBadges', () => {
  it('shows the effective discount after rounding, not the configured percent', () => {
    expect(productBadges({ price: 315, basePrice: 350, trending: false, stock: 10 }).discount).toBe(10);
  });
  it('has no discount when the price equals the base price', () => {
    expect(productBadges({ price: 350, basePrice: 350, trending: false, stock: 10 }).discount).toBeNull();
  });
  it('marks 1 to 3 items as limited and 0 as sold out', () => {
    expect(productBadges({ price: 1, basePrice: 1, trending: false, stock: 3 }).limited).toBe(true);
    expect(productBadges({ price: 1, basePrice: 1, trending: false, stock: 1 }).limited).toBe(true);
    expect(productBadges({ price: 1, basePrice: 1, trending: false, stock: 4 }).limited).toBe(false);
    const sold = productBadges({ price: 1, basePrice: 1, trending: false, stock: 0 });
    expect(sold.soldOut).toBe(true);
    expect(sold.limited).toBe(false);
  });
});

describe('ProductCard', () => {
  it('says "كمية محدودة" without revealing the stock count', () => {
    const { container } = renderCard(product({ stock: 2, price: 99, basePrice: 99, discountPercent: 0 }));
    expect(screen.getByText('كمية محدودة')).toBeTruthy();
    expect(container.textContent).not.toMatch(/(^|\D)2(\D|$)/);
  });

  it('shows price, struck base price and the effective discount badge', () => {
    renderCard(product());
    expect(screen.getByTestId('text-price-42').textContent).toContain('315');
    expect(screen.getByText(/350/).className).toContain('line-through');
    expect(screen.getByText('-10%')).toBeTruthy();
  });

  it('replaces the add button with a disabled "نفد المخزون" button when sold out', () => {
    renderCard(product({ stock: 0 }));
    const button = screen.getByTestId('button-add-42') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain('نفد المخزون');
    expect(screen.queryByText('كمية محدودة')).toBeNull();
  });

  it('links the image, name and view button to the product page', () => {
    renderCard(product());
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links.every((href) => href === '/product/42')).toBe(true);
    expect(screen.getByLabelText('عرض المنتج')).toBeTruthy();
  });
});

describe('ProductCard accessibility', () => {
  it('exposes discount and limited-quantity badges to screen readers', () => {
    renderCard(product({ stock: 2 }));
    for (const text of ['كمية محدودة', '-10%']) {
      const el = screen.getByText(text, { exact: false });
      expect(el.closest('[aria-hidden="true"]'), text).toBeNull();
    }
  });
});

describe('SectionHeader', () => {
  it('renders eyebrow, an h2 title and an optional "عرض الكل" link', async () => {
    const { SectionHeader } = await import('../src/components/section-header');
    render(<SectionHeader eyebrow="لفترة محدودة" title="العروض" href="/store" />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('العروض');
    expect(screen.getByText('لفترة محدودة')).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/store');
    expect(screen.getByRole('link').textContent).toContain('عرض الكل');
  });
});
