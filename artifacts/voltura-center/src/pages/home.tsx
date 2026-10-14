import { useEffect, useState } from 'react';
import { Link } from 'wouter';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Truck, ShieldCheck, Wrench } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { useListCategories, useListBrands, useListProducts } from '@workspace/api-client-react';
import { Shell } from '@/components/shell';
import { ProductGrid } from '@/components/product-card';
import { useLang, WA_LINK } from '@/lib/i18n';
import { btnDark, btnPrimary, useSeo } from '@/lib/util';

const SLIDES = [
  { image: 'hero.webp', href: '/store', tagAr: 'تجميعات الألعاب', tagEn: 'GAMING PC BUILDS', h1Ar: 'جهّز', h1En: 'Build your', h2Ar: 'جهاز أحلامك.', h2En: 'dream rig.',
    pAr: 'أجهزة جاهزة بأقوى المواصفات للألعاب. اختر بثقة والتوصيل داخل ليبيا.', pEn: 'Pre-built gaming PCs with top specs. Choose with confidence, delivered across Libya.' },
  { image: 'keyboard.webp', href: '/store', tagAr: 'عتاد مميز', tagEn: 'FEATURED HARDWARE', h1Ar: 'أحدث', h1En: 'Next-level', h2Ar: 'القطع والعتاد.', h2En: 'hardware.',
    pAr: 'كروت شاشة ومعالجات وشاشات وتخزين من أفضل العلامات، بضمان حقيقي.', pEn: 'GPUs, CPUs, monitors and storage from top brands, with a genuine warranty.' },
  { image: 'mouse.webp', href: '/store', tagAr: 'ملحقات الألعاب', tagEn: 'GAMING ACCESSORIES', h1Ar: 'كمّل', h1En: 'Complete your', h2Ar: 'تجهيزاتك.', h2En: 'setup.',
    pAr: 'سماعات وماوسات ولوحات مفاتيح وكل ما يكمّل مكتب ألعابك.', pEn: 'Headsets, mice, keyboards and everything that completes your gaming desk.' },
];

export default function Home() {
  const { t, lang } = useLang();
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setSlide((n) => (n + 1) % SLIDES.length), 6500);
    return () => window.clearInterval(id);
  }, [slide]);
  const cur = SLIDES[slide]!;
  useSeo(
    t('الرئيسية', 'Home'),
    t('فولتورا سنتر: وجهتك في ليبيا لقطع الكمبيوتر وتجهيزات الألعاب. توصيل لكل المدن والدفع عند الاستلام.', 'Voltura Center: Libya\'s destination for computer parts and gaming setups. Delivery to every city, cash on delivery.'),
    `${window.location.origin}${import.meta.env.BASE_URL}images/hero.webp`,
  );
  const cats = useListCategories();
  const brands = useListBrands();
  const featured = useListProducts({ sort: 'featured', limit: 8 });
  const arrivals = useListProducts({ sort: 'newest', limit: 8 });
  const brandNames = brands.data?.map((b) => b.name) ?? ['Gravastar', 'YUNZII', 'Lian Li', 'ATK GEAR', 'FIFINE', 'ASUS', 'HyperX', 'Logitech'];

  return (
    <Shell>
      <section className="mx-auto max-w-6xl px-4 pt-4" aria-roledescription="carousel" data-testid="hero-slider">
        <div className="relative overflow-hidden rounded-[2rem] bg-ink text-ink-foreground shadow-[0_0_50px_hsl(var(--primary)/0.12)]">
          <AnimatePresence mode="wait">
            <motion.div key={slide} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }} className="relative min-h-[28rem] md:min-h-[34rem]">
              <img src={`${import.meta.env.BASE_URL}images/${cur.image}`} alt="" width={1400} height={1400} fetchPriority={slide === 0 ? 'high' : 'auto'} className="absolute inset-0 h-full w-full object-cover opacity-45" />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-transparent md:bg-gradient-to-r rtl:md:bg-gradient-to-l" />
              <div className="relative flex min-h-[28rem] flex-col justify-end gap-5 p-6 md:min-h-[34rem] md:max-w-2xl md:p-12">
                <div className="w-fit rounded-full bg-primary px-3 py-1 font-mono text-[11px] font-bold tracking-[0.25em] text-primary-foreground">{t(cur.tagAr, cur.tagEn)}</div>
                <h1 className="font-display text-5xl font-bold leading-[1.05] md:text-7xl">
                  {t(cur.h1Ar, cur.h1En)}
                  <span className="block text-primary drop-shadow-[0_0_18px_hsl(var(--primary)/0.6)]">{t(cur.h2Ar, cur.h2En)}</span>
                </h1>
                <p className="max-w-md text-base text-ink-foreground/75">{t(cur.pAr, cur.pEn)}</p>
                <div className="flex flex-wrap gap-3">
                  <Link href={cur.href} className={btnPrimary} data-testid="link-hero-store">
                    {t('تسوّق الآن', 'Shop now')} <ArrowUpRight size={18} className="rtl:-scale-x-100" />
                  </Link>
                  <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/30 px-5 text-sm font-semibold" data-testid="link-hero-whatsapp">
                    <FaWhatsapp size={18} /> {t('اسألنا', 'Ask us')}
                  </a>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>
          <div className="absolute bottom-4 end-5 flex gap-1.5" role="tablist" aria-label="slides">
            {SLIDES.map((_, i) => (
              <button key={i} role="tab" aria-selected={i === slide} aria-label={`${i + 1}`} onClick={() => setSlide(i)} data-testid={`dot-slide-${i}`}
                className={`h-2 cursor-pointer rounded-full transition-all ${i === slide ? 'w-7 bg-primary' : 'w-2 bg-white/40'}`} />
            ))}
          </div>
        </div>
      </section>

      <div className="mt-8 overflow-hidden border-y border-border py-4" dir="ltr" aria-label="brands">
        <div className="marquee-track gap-10">
          {[...brandNames, ...brandNames, ...brandNames, ...brandNames].map((b, i) => (
            <span key={i} className="flex items-center gap-10 font-display text-2xl font-bold text-foreground/30">
              {b} <span className="h-2 w-2 rotate-45 bg-primary" />
            </span>
          ))}
        </div>
      </div>

      <section className="mx-auto mt-14 max-w-6xl px-4">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold md:text-4xl">{t('تسوّق حسب الفئة', 'Shop by category')}</h2>
          <Link href="/store" className="text-sm font-semibold underline underline-offset-4" data-testid="link-all-products">{t('الكل', 'All')}</Link>
        </div>
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
          {cats.isLoading && Array.from({ length: 10 }).map((_, i) => <div key={i} className="skel h-20" />)}
          {cats.isError && <button onClick={() => cats.refetch()} className={btnDark} data-testid="button-retry-categories">{t('إعادة المحاولة', 'Retry')}</button>}
          {cats.data?.map((c, i) => (
            <Link
              key={c.id}
              href={`/store?category=${c.id}`}
              data-testid={`link-category-${c.slug}`}
              className="group relative flex h-20 items-end justify-between overflow-hidden rounded-2xl border border-card-border bg-card p-3 transition hover:-translate-y-0.5 hover:border-foreground"
            >
              <span className="font-semibold">{lang === 'ar' ? c.nameArabic : c.nameEnglish}</span>
              <span className="font-mono text-xs text-muted-foreground transition group-hover:text-accent">{String(i + 1).padStart(2, '0')}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4" data-testid="section-featured">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold md:text-4xl">{t('منتجات مميزة', 'Featured products')}</h2>
          <Link href="/store" className="text-sm font-semibold text-primary underline underline-offset-4">{t('الكل', 'All')}</Link>
        </div>
        <ProductGrid items={featured.data?.items} isLoading={featured.isLoading} isError={featured.isError} refetch={featured.refetch} />
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4" data-testid="section-new-arrivals">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="font-display text-2xl font-bold md:text-4xl">{t('وصل حديثاً', 'New arrivals')}</h2>
          <Link href="/store?sort=newest" className="text-sm font-semibold text-primary underline underline-offset-4">{t('الكل', 'All')}</Link>
        </div>
        <ProductGrid items={arrivals.data?.items} isLoading={arrivals.isLoading} isError={arrivals.isError} refetch={arrivals.refetch} />
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4" data-testid="section-why-voltura">
        <h2 className="mb-5 font-display text-2xl font-bold md:text-4xl">{t('لماذا فولتورا سنتر؟', 'Why Voltura Center?')}</h2>
        <div className="grid gap-px overflow-hidden rounded-[2rem] bg-border md:grid-cols-3">
          {[
            { i: Truck, n: '01', a: 'توصيل سريع لكل المدن الليبية', b: 'Fast delivery across Libyan cities', ad: 'نوصّل طلبك إلى مدينتك بسرعة وبتتبع كامل لحالة الطلب.', bd: 'We deliver your order to your city fast, with full order tracking.' },
            { i: ShieldCheck, n: '02', a: 'ضمان أصلي', b: 'Genuine warranty', ad: 'منتجات أصلية مع ضمان حقيقي على كل قطعة.', bd: 'Original products with a genuine warranty on every part.' },
            { i: Wrench, n: '03', a: 'دعم فني للعتاد', b: 'Hardware support', ad: 'فريقنا يساعدك في اختيار القطع المتوافقة وحل أي مشكلة.', bd: 'Our team helps you pick compatible parts and solve any issue.' },
          ].map((f) => (
            <div key={f.n} className="bg-card p-6">
              <div className="flex items-center justify-between">
                <f.i size={24} className="text-primary" />
                <span className="font-mono text-xs text-accent">{f.n}</span>
              </div>
              <h3 className="mt-6 font-display text-lg font-bold">{t(f.a, f.b)}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{t(f.ad, f.bd)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4">
        <div className="flex flex-col items-start justify-between gap-5 rounded-[2rem] bg-primary p-8 text-primary-foreground md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-3xl font-bold md:text-4xl">{t('محتار بين خيارين؟', 'Torn between two?')}</h2>
            <p className="mt-1 opacity-75">{t('راسلنا على واتساب ونساعدك تختار الأنسب لميزانيتك.', 'Message us on WhatsApp and we will help you choose the best fit for your budget.')}</p>
          </div>
          <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className={btnDark} data-testid="link-cta-whatsapp">
            <FaWhatsapp size={18} /> {t('تواصل عبر واتساب', 'Chat on WhatsApp')}
          </a>
        </div>
      </section>
    </Shell>
  );
}
