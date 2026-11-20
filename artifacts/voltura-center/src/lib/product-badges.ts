import type { Product } from '@workspace/api-client-react';

export type ProductBadges = { discount: number | null; trending: boolean; limited: boolean; soldOut: boolean };

/**
 * Shopper-facing badges. The discount is the effective one after price rounding;
 * stock is reduced to "limited" / "sold out" so the exact count is never shown.
 */
export function productBadges(p: Pick<Product, 'price' | 'basePrice' | 'trending' | 'stock'>): ProductBadges {
  const discount = p.basePrice > p.price && p.basePrice > 0
    ? Math.round(((p.basePrice - p.price) / p.basePrice) * 100)
    : null;
  return {
    discount: discount && discount > 0 ? discount : null,
    trending: p.trending,
    limited: p.stock >= 1 && p.stock <= 3,
    soldOut: p.stock <= 0,
  };
}
