import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Product } from '@workspace/api-client-react';

const api = vi.hoisted(() => ({
  slides: [] as unknown[],
  brands: [] as unknown[],
  products: [] as unknown[],
}));

vi.mock('@workspace/api-client-react', () => ({
  customFetch: vi.fn(),
  useListHeroSlides: () => ({ data: api.slides, isLoading: false }),
  useListBrands: () => ({ data: api.brands, isLoading: false }),
  useListCategories: () => ({ data: [{ id: '3', nameArabic: 'سماعات', nameEnglish: 'Headsets', slug: 'headsets', sortOrder: 0 }], isLoading: false }),
  useListProducts: () => ({ data: { items: api.products, total: api.products.length }, isLoading: false, isError: false, refetch: () => {} }),
  useListAnnouncements: () => ({ data: [] }),
}));
vi.mock('../src/components/shell', () => ({ Shell: ({ children }: { children: ReactNode }) => <main>{children}</main> }));
vi.mock('../src/components/product-card', () => ({
  ProductGrid: ({ items }: { items?: Product[] }) => <div>{items?.map((p) => <span key={p.id} data-testid="grid-item">{p.id}</span>)}</div>,
}));
vi.mock('../src/lib/util', () => ({ btnDark: '', btnPrimary: '', btnGhost: '', useSeo: () => {} }));

import Home, { pickOffers } from '../src/pages/home';
import { LangProvider } from '../src/lib/i18n';

class NoopObserver { observe() {} unobserve() {} disconnect() {} }
function renderHome() {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  vi.stubGlobal('ResizeObserver', NoopObserver);
  vi.stubGlobal('IntersectionObserver', NoopObserver);
  return render(<LangProvider><Home /></LangProvider>);
}

const p = (id: string, price: number, basePrice: number) => ({ id, price, basePrice } as Product);

afterEach(() => {
  vi.unstubAllGlobals();
  api.slides = [];
  api.brands = [];
  api.products = [];
});

describe('pickOffers', () => {
  it('keeps only discounted products, in order, capped at 8', () => {
    const items = [p('a', 90, 100), p('b', 50, 50), ...Array.from({ length: 10 }, (_, i) => p(`d${i}`, 1, 2))];
    const result = pickOffers(items);
    expect(result.map((x) => x.id)).toEqual(['a', 'd0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6']);
  });
});

describe('Home', () => {
  it('falls back to the built-in banner when there are no slides, and hides empty sections', () => {
    api.products = [p('x', 50, 50)];
    renderHome();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('طوّر');
    expect(screen.queryByText('العروض')).toBeNull();
    expect(screen.queryByText('الماركات لدينا')).toBeNull();
    expect(screen.getByTestId('section-trending')).toBeTruthy();
    expect(screen.getByTestId('section-staff-picks')).toBeTruthy();
  });

  it('shows admin slides, offers and brand logos when they exist', () => {
    api.slides = [{ id: 's1', imageUrl: '/objects/s1.webp', titleArabic: 'عرض الشتاء', subtitleArabic: null, ctaLabelArabic: 'تسوّق', linkUrl: '/store', active: true, sortOrder: 0 }];
    api.brands = [{ id: '7', name: 'HyperX', slug: 'hyperx', logoUrl: '/objects/hx.png' }, { id: '8', name: 'ATK', slug: 'atk', logoUrl: null }];
    api.products = [p('x', 90, 100)];
    renderHome();
    expect(screen.getByText('عرض الشتاء')).toBeTruthy();
    expect(screen.getByText('العروض')).toBeTruthy();
    expect(screen.getByText('الماركات لدينا')).toBeTruthy();
    expect(screen.getByRole('link', { name: /HyperX/ }).getAttribute('href')).toBe('/store?brand=7');
    expect(screen.getByAltText('HyperX')).toBeTruthy();
    expect(screen.getByRole('link', { name: /ATK/ })).toBeTruthy();
  });
});
