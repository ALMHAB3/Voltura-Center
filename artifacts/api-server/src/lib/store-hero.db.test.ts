// Runs only against a disposable database: LOCAL_TEST_DATABASE_URL=postgres://… (creates public.settings if missing).
import test from "node:test";
import assert from "node:assert/strict";

const url = process.env.LOCAL_TEST_DATABASE_URL;

test("hero slides and brand logos round-trip through the settings store", { skip: !url }, async () => {
  process.env.DATABASE_URL = url;
  const { pool } = await import("@workspace/db");
  const { listHeroSlides, mutateHeroSlide, readBrandLogos, setBrandLogo } = await import("./store-hero");
  await pool.query(`CREATE TABLE IF NOT EXISTS public.settings(key text PRIMARY KEY, value jsonb, updated_at timestamptz DEFAULT now())`);
  await pool.query(`DELETE FROM public.settings WHERE key IN ('voltura.web.heroSlides','voltura.web.brandLogos')`);
  try {
    const first = await mutateHeroSlide("create", null, { imageUrl: "/objects/a.webp", titleArabic: "عرض", active: true, linkUrl: "/store" });
    const second = await mutateHeroSlide("create", null, { imageUrl: "/objects/b.webp", titleArabic: "ثاني", active: false, subtitleArabic: " " });
    assert.equal(first!.sortOrder, 0);
    assert.equal(second!.sortOrder, 1);
    assert.equal(second!.subtitleArabic, null);
    assert.deepEqual((await listHeroSlides({ activeOnly: true })).map((s) => s.id), [first!.id]);
    assert.equal((await listHeroSlides({ activeOnly: false })).length, 2);

    await assert.rejects(mutateHeroSlide("update", first!.id, { linkUrl: "javascript:alert(1)" }), { code: "invalid" });
    await assert.rejects(mutateHeroSlide("create", null, { imageUrl: "/x", titleArabic: "x", active: true, linkUrl: "//evil.com" }), { code: "invalid" });
    const updated = await mutateHeroSlide("update", first!.id, { titleArabic: "جديد" });
    assert.equal(updated!.titleArabic, "جديد");
    assert.equal(updated!.linkUrl, "/store");
    await mutateHeroSlide("delete", second!.id, {});
    await assert.rejects(mutateHeroSlide("delete", second!.id, {}), { code: "not_found" });
    assert.equal((await listHeroSlides({ activeOnly: false })).length, 1);

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await setBrandLogo("7", "/objects/logo.png", client);
      await setBrandLogo("8", undefined, client);
      await client.query("COMMIT");
      assert.deepEqual(await readBrandLogos(), { "7": "/objects/logo.png" });
      await client.query("BEGIN");
      await setBrandLogo("7", null, client);
      await client.query("COMMIT");
      assert.deepEqual(await readBrandLogos(), {});
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
});
