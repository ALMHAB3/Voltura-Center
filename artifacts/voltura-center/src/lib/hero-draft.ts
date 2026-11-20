import type { HeroSlideInput } from '@workspace/api-client-react';

export type HeroDraft = {
  imageUrl: string;
  titleArabic: string;
  subtitleArabic: string;
  ctaLabelArabic: string;
  linkUrl: string;
  active: boolean;
  sortOrder: string;
};

export const emptyHeroDraft: HeroDraft = {
  imageUrl: '', titleArabic: '', subtitleArabic: '', ctaLabelArabic: '', linkUrl: '', active: true, sortOrder: '0',
};

/** Same rule as the server: a same-site path or an https link. */
const safeLink = (url: string) => /^\/(?![/\\])/.test(url) || /^https:\/\/[^\s/]/.test(url);
const orNull = (value: string) => value.trim() || null;

export function heroDraftToPayload(d: HeroDraft): { payload: HeroSlideInput } | { error: string } {
  const titleArabic = d.titleArabic.trim();
  const linkUrl = orNull(d.linkUrl);
  const sortOrder = Number(d.sortOrder);
  if (!d.imageUrl.trim()) return { error: 'ارفع صورة للشريحة.' };
  if (!titleArabic) return { error: 'أدخل عنوان الشريحة.' };
  if (linkUrl && !safeLink(linkUrl)) return { error: 'الرابط يجب أن يبدأ بـ / أو https://' };
  if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > 9999) return { error: 'رقم الترتيب غير صحيح.' };
  return {
    payload: {
      imageUrl: d.imageUrl.trim(),
      titleArabic,
      subtitleArabic: orNull(d.subtitleArabic),
      ctaLabelArabic: orNull(d.ctaLabelArabic),
      linkUrl,
      active: d.active,
      sortOrder,
    },
  };
}
