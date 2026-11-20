import test from "node:test";
import assert from "node:assert/strict";
import { discountedLydSql, roundDiscountedPrice } from "./pricing";

// [base, discountPercent, expected price] — values confirmed by the store owner.
const cases: Array<[number, number, number]> = [
  [350, 11, 315], // 311.5 → up to 315
  [350, 12, 310], // 308 → up to 310
  [100, 12, 90], // 88 → up to 90
  [100, 3, 95], // 97 → 100 would erase the discount, so down to 95
  [315, 0, 315], // no discount, no rounding
  [320, 10, 290], // 288 → up to 290
  [3, 50, 1.5], // 5 ≥ base and 0 is free: keep the raw price
  [0, 20, 0],
  [99.5, 10, 90], // 89.55 → up to 90
];

for (const [base, pct, expected] of cases) {
  test(`roundDiscountedPrice(${base}, ${pct}) = ${expected}`, () => {
    assert.equal(roundDiscountedPrice(base, pct), expected);
  });
}

test("SQL expression matches the TypeScript rule", { skip: !process.env.PRICING_DATABASE_URL }, async () => {
  process.env.DATABASE_URL = process.env.PRICING_DATABASE_URL;
  const { pool } = await import("@workspace/db");
  try {
    for (const [base, pct, expected] of cases) {
      const { rows } = await pool.query(
        `SELECT (${discountedLydSql("$1::numeric", "$2::int")})::float AS p`,
        [base, pct],
      );
      assert.equal(rows[0].p, expected, `SQL for ${base} @ ${pct}%`);
    }
  } finally {
    await pool.end();
  }
});
