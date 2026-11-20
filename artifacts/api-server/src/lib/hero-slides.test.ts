import test from "node:test";
import assert from "node:assert/strict";
import { isSafeLink, normalizeHeroSlides, attachBrandLogos } from "./hero-slides";

test("isSafeLink accepts internal paths and https links", () => {
  assert.equal(isSafeLink("/store?category=3"), true);
  assert.equal(isSafeLink("https://x.ly/a"), true);
});

test("isSafeLink rejects scripts, protocol-relative, http, data and empty links", () => {
  for (const bad of ["javascript:alert(1)", "//evil.com", "http://x.ly", "data:text/html,x", "", " /store", "/\\evil.com"]) {
    assert.equal(isSafeLink(bad), false, bad);
  }
});

const slide = (over: Record<string, unknown>) => ({
  id: "a", imageUrl: "/objects/a.webp", titleArabic: "عنوان", subtitleArabic: null,
  ctaLabelArabic: null, linkUrl: null, active: true, sortOrder: 0, ...over,
});

test("normalizeHeroSlides drops slides without a title or image and sorts by order", () => {
  const result = normalizeHeroSlides([
    slide({ id: "c", sortOrder: 2 }),
    slide({ id: "x", titleArabic: "  " }),
    slide({ id: "y", imageUrl: "" }),
    slide({ id: "b", sortOrder: 1 }),
    "junk",
  ]);
  assert.deepEqual(result.map((s) => s.id), ["b", "c"]);
});

test("normalizeHeroSlides returns [] for non-arrays", () => {
  assert.deepEqual(normalizeHeroSlides(null), []);
  assert.deepEqual(normalizeHeroSlides({}), []);
});

test("attachBrandLogos adds logoUrl or null to every brand", () => {
  const rows = [{ id: "1", name: "A", slug: "a" }, { id: "2", name: "B", slug: "b" }];
  assert.deepEqual(attachBrandLogos(rows, { "2": "/objects/b.png" }), [
    { id: "1", name: "A", slug: "a", logoUrl: null },
    { id: "2", name: "B", slug: "b", logoUrl: "/objects/b.png" },
  ]);
  assert.deepEqual(attachBrandLogos(rows, null).map((r) => r.logoUrl), [null, null]);
});
