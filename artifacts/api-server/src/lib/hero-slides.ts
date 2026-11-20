// Pure helpers for hero slides and brand logos (no database import, so they are unit-testable).

export type HeroSlide = {
  id: string;
  imageUrl: string;
  titleArabic: string;
  subtitleArabic: string | null;
  ctaLabelArabic: string | null;
  linkUrl: string | null;
  active: boolean;
  sortOrder: number;
};

/** Only same-site paths ("/store?…") or https links; never scripts, protocol-relative or http. */
export function isSafeLink(url: string): boolean {
  if (/^\/(?![/\\])/.test(url)) return true;
  try {
    return new URL(url).protocol === "https:" && url.startsWith("https://");
  } catch {
    return false;
  }
}

function isSlide(value: unknown): value is HeroSlide {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<HeroSlide>;
  return typeof s.id === "string"
    && typeof s.imageUrl === "string" && s.imageUrl.trim().length > 0
    && typeof s.titleArabic === "string" && s.titleArabic.trim().length > 0
    && typeof s.active === "boolean"
    && Number.isInteger(s.sortOrder) && Number(s.sortOrder) >= 0;
}

export function normalizeHeroSlides(value: unknown): HeroSlide[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isSlide)
    .map((s) => ({
      ...s,
      subtitleArabic: s.subtitleArabic ?? null,
      ctaLabelArabic: s.ctaLabelArabic ?? null,
      linkUrl: s.linkUrl ?? null,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export type BrandLogos = Record<string, string>;

export function attachBrandLogos<T extends { id: string }>(rows: T[], logos: BrandLogos | null): Array<T & { logoUrl: string | null }> {
  return rows.map((row) => ({ ...row, logoUrl: logos?.[row.id] ?? null }));
}
