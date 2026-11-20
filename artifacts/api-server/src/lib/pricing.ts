/**
 * Discounted price rule (store owner's choice):
 *   raw  = base × (100 − pct) / 100
 *   up   = ceil(raw / 5) × 5      → used when it still keeps a discount (up < base)
 *   down = floor(raw / 5) × 5     → used otherwise, when it is still above 0
 *   else the raw price, to 2 decimals (only for very small prices)
 * No discount means the base price is returned untouched.
 *
 * The SQL expression is the source of truth (catalog listing, price filters,
 * sorting and order creation all use it); the TypeScript mirror documents and
 * tests the same rule.
 */
export function roundDiscountedPrice(base: number, pct: number): number {
  if (pct === 0) return base;
  const raw = (base * (100 - pct)) / 100;
  const up = Math.ceil(raw / 5) * 5;
  if (up < base) return up;
  const down = Math.floor(raw / 5) * 5;
  if (down > 0) return down;
  return Math.round(raw * 100) / 100;
}

/** SQL numeric expression for the rule above. Inputs must be pure expressions. */
export function discountedLydSql(baseSql: string, pctSql: string): string {
  const raw = `((${baseSql})::numeric*(100-(${pctSql}))/100)`;
  const up = `(ceil(${raw}/5)*5)`;
  const down = `(floor(${raw}/5)*5)`;
  return `(CASE WHEN (${pctSql})=0 THEN (${baseSql})::numeric
    WHEN ${up}<(${baseSql})::numeric THEN ${up}
    WHEN ${down}>0 THEN ${down}
    ELSE round(${raw},2) END)`;
}
