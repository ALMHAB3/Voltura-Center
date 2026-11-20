import { randomUUID } from "node:crypto";
import { metadataLock, saveSetting, setting, StoreError, transaction, type StoreClient } from "./store-db";
import { isSafeLink, normalizeHeroSlides, type BrandLogos, type HeroSlide } from "./hero-slides";

const KEY = "heroSlides";
type SlideFields = Omit<HeroSlide, "id">;

async function readSlides(client?: StoreClient) {
  return normalizeHeroSlides(await setting<unknown>(KEY, [], client));
}

export async function listHeroSlides({ activeOnly }: { activeOnly: boolean }, client?: StoreClient) {
  const slides = await readSlides(client);
  return activeOnly ? slides.filter((slide) => slide.active) : slides;
}

const blankToNull = (value: string | null | undefined) => (value && value.trim() ? value.trim() : null);

function validate(fields: SlideFields): SlideFields {
  const normalized: SlideFields = {
    ...fields,
    imageUrl: fields.imageUrl.trim(),
    titleArabic: fields.titleArabic.trim(),
    subtitleArabic: blankToNull(fields.subtitleArabic),
    ctaLabelArabic: blankToNull(fields.ctaLabelArabic),
    linkUrl: blankToNull(fields.linkUrl),
  };
  if (normalized.linkUrl && !isSafeLink(normalized.linkUrl)) {
    throw new StoreError("invalid", "Use a /path or https:// link.");
  }
  if (!normalized.imageUrl || !normalized.titleArabic || typeof normalized.active !== "boolean"
    || !Number.isInteger(normalized.sortOrder) || normalized.sortOrder < 0 || normalized.sortOrder > 9999) {
    throw new StoreError("invalid", "Check the hero slide fields.");
  }
  return normalized;
}

export async function mutateHeroSlide(
  operation: "create" | "update" | "delete",
  id: string | null,
  data: Partial<SlideFields>,
) {
  return transaction(async (tx) => {
    await metadataLock(tx, KEY);
    const slides = await readSlides(tx);
    const previous = slides.find((slide) => slide.id === id);
    if (operation !== "create" && !previous) throw new StoreError("not_found", "Hero slide not found.", 404);
    if (operation === "delete") {
      await saveSetting(KEY, slides.filter((slide) => slide.id !== id), tx);
      return null;
    }
    const nextOrder = slides.reduce((max, slide) => Math.max(max, slide.sortOrder + 1), 0);
    const base: SlideFields = previous ?? {
      imageUrl: "", titleArabic: "", subtitleArabic: null, ctaLabelArabic: null, linkUrl: null, active: true, sortOrder: nextOrder,
    };
    const defined = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)) as Partial<SlideFields>;
    const slide: HeroSlide = { ...validate({ ...base, ...defined }), id: previous?.id ?? randomUUID() };
    const updated = operation === "create" ? [...slides, slide] : slides.map((s) => (s.id === id ? slide : s));
    await saveSetting(KEY, updated, tx);
    return slide;
  });
}

const LOGOS = "brandLogos";

export async function readBrandLogos(client?: StoreClient): Promise<BrandLogos> {
  const value = await setting<unknown>(LOGOS, {}, client);
  return value && typeof value === "object" && !Array.isArray(value) ? (value as BrandLogos) : {};
}

/** undefined leaves the logo alone, null/blank removes it. */
export async function setBrandLogo(brandId: string, logoUrl: string | null | undefined, client: StoreClient) {
  if (logoUrl === undefined) return;
  await metadataLock(client, LOGOS);
  const logos = { ...(await readBrandLogos(client)) };
  const value = blankToNull(logoUrl);
  if (value) logos[brandId] = value;
  else delete logos[brandId];
  await saveSetting(LOGOS, logos, client);
}
