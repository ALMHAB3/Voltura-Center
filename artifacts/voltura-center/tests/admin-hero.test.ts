import { describe, expect, it } from 'vitest';
import { heroDraftToPayload, type HeroDraft } from '../src/lib/hero-draft';

const draft = (over: Partial<HeroDraft> = {}): HeroDraft => ({
  imageUrl: '/objects/a.webp', titleArabic: ' عرض الشتاء ', subtitleArabic: '', ctaLabelArabic: '', linkUrl: '', active: true, sortOrder: '0', ...over,
});

describe('heroDraftToPayload', () => {
  it('trims text and turns blank optional fields into null', () => {
    expect(heroDraftToPayload(draft())).toEqual({
      payload: { imageUrl: '/objects/a.webp', titleArabic: 'عرض الشتاء', subtitleArabic: null, ctaLabelArabic: null, linkUrl: null, active: true, sortOrder: 0 },
    });
  });

  it('requires an image and a title', () => {
    expect(heroDraftToPayload(draft({ imageUrl: '' }))).toEqual({ error: 'ارفع صورة للشريحة.' });
    expect(heroDraftToPayload(draft({ titleArabic: '  ' }))).toEqual({ error: 'أدخل عنوان الشريحة.' });
  });

  it('accepts /paths and https links only', () => {
    expect('payload' in heroDraftToPayload(draft({ linkUrl: '/store?category=3' }))).toBe(true);
    expect('payload' in heroDraftToPayload(draft({ linkUrl: 'https://x.ly' }))).toBe(true);
    for (const bad of ['javascript:alert(1)', '//evil.com', 'http://x.ly', 'store']) {
      expect(heroDraftToPayload(draft({ linkUrl: bad }))).toEqual({ error: 'الرابط يجب أن يبدأ بـ / أو https://' });
    }
  });

  it('rejects an invalid display order', () => {
    expect(heroDraftToPayload(draft({ sortOrder: '-1' }))).toEqual({ error: 'رقم الترتيب غير صحيح.' });
    expect(heroDraftToPayload(draft({ sortOrder: '1.5' }))).toEqual({ error: 'رقم الترتيب غير صحيح.' });
  });
});
