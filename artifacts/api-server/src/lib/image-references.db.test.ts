// Runs only against a disposable database: LOCAL_TEST_DATABASE_URL=postgres://… (creates minimal tables if missing).
// Regression: hero slide images and brand logos are referenced from settings, not product_images,
// and must be protected from the hourly unattached-upload cleanup.
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const url = process.env.LOCAL_TEST_DATABASE_URL;

test("uploads referenced by hero slides or brand logos count as referenced", { skip: !url }, async () => {
  process.env.DATABASE_URL = url;
  const { db, pool } = await import("@workspace/db");
  const { referenced } = await import("./image-cleanup");
  await pool.query(`CREATE TABLE IF NOT EXISTS public.settings(key text PRIMARY KEY, value jsonb, updated_at timestamptz DEFAULT now())`);
  await pool.query(`CREATE TABLE IF NOT EXISTS public.product_images(id serial PRIMARY KEY, storage_path text)`);
  const upload = (id: string) => ({ objectPath: `/objects/uploads/${id}` }) as Parameters<typeof referenced>[1];
  const hero = randomUUID(), logo = randomUUID(), loose = randomUUID();
  try {
    await pool.query(`INSERT INTO public.settings(key,value) VALUES('voltura.web.heroSlides',$1::jsonb)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
      [JSON.stringify([{ id: "s", imageUrl: `/objects/images/${hero}`, titleArabic: "x", active: true, sortOrder: 0 }])]);
    await pool.query(`INSERT INTO public.settings(key,value) VALUES('voltura.web.brandLogos',$1::jsonb)
      ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
      [JSON.stringify({ "7": `/objects/images/${logo.toUpperCase()}` })]);
    await db.transaction(async (tx) => {
      assert.equal(await referenced(tx, upload(hero)), true, "hero slide image");
      assert.equal(await referenced(tx, upload(logo)), true, "brand logo (case-insensitive)");
      assert.equal(await referenced(tx, upload(loose)), false, "unreferenced upload");
    });
  } finally {
    await pool.query(`DELETE FROM public.settings WHERE key IN ('voltura.web.heroSlides','voltura.web.brandLogos')`);
    await pool.end();
  }
});
