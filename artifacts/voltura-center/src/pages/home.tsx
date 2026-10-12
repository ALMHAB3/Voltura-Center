import { Link } from 'wouter';
import { motion } from 'framer-motion';
import { ArrowUpRight, Truck, ShieldCheck, Gift } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { useListCategories, useListBrands, useListProducts } from '@workspace/api-client-react';
import { Shell } from '@/components/shell';
import { ProductGrid } from '@/components/product-card';
import { useLang, WA_LINK } from '@/lib/i18n';
import { btnDark, btnPrimary, useSeo } from '@/lib/util';

export default function Home() {
  const { t, lang } = useLang();
  useSeo(
    t('الرئيسية', 'Home'),
    t('فولتورا سنتر: وجهتك في ليبيا لملحقات الألعاب وتجهيزات المكتب. الدفع عند الاستلام.', 'Voltura Center: Libya\'s destination for gaming peripherals and desk setups. Cash on delivery.'),
    `${window.location.origin}${import.meta.env.BASE_URL}images/hero.webp`,
  );
  const cats = useListCategories();
  const brands = useListBrands();
  const trending = useListProducts({ trending: true, limit: 8 });
  const featured = useListProducts({ sort: 'featured', limit: 4 });
  const brandNames = brands.data?.map((b) => b.name) ?? ['Gravastar', 'YUNZII', 'Lian Li', 'ATK GEAR', 'FIFINE', 'ASUS', 'HyperX', 'Logitech'];

  return (
    <Shell>
      <section className="mx-auto max-w-6xl px-4 pt-4">
        <div className="relative overflow-hidden rounded-[2rem] bg-foreground text-background">
          <img src={`${import.meta.env.BASE_URL}images/hero.webp`} alt="" width={1400} height={1400} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover opacity-45" />
          <div className="absolute inset-0 bg-gradient-to-t from-foreground via-foreground/60 to-transparent md:bg-gradient-to-r rtl:md:bg-gradient-to-l" />
          <div className="relative flex min-h-[28rem] flex-col justify-end gap-5 p-6 md:min-h-[34rem] md:max-w-2xl md:p-12">
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="w-fit rounded-full bg-primary px-3 py-1 font-mono text-[11px] font-bold tracking-[0.25em] text-primary-foreground">
              {t('ليبيا - الدفع عند الاستلام', 'LIBYA - CASH ON DELIVERY')}
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="font-display text-5xl font-bold leading-[1.05] md:text-7xl">
              {t('رقّي', 'Level up')}
              <span className="block text-primary">{t('مكتبك.', 'your desk.')}</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.25 }} className="max-w-md text-base text-background/75">
              {t('سماعات، ماوسات، كيبوردات وكل ما يكمّل ستاب ألعابك. اختر بثقة واستلم عند الباب.', 'Headsets, mice, keyboards and everything that completes your setup. Choose with confidence, pay at your door.')}
            </motion.p>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }} className="flex flex-wrap gap-3">
              <Link href="/store" className={btnPrimary} data-testid="link-hero-store">
                {t('تسوّق الآن', 'Shop now')} <ArrowUpRight size={18} className="rtl:-scale-x-100" />
              </Link>
              <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-white/30 px-5 text-sm font-semibold" data-testid="link-hero-whatsapp">
                <FaWhatsapp size={18} /> {t('اسألنا', 'Ask us')}
              </a>
            </motion.div>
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

      <section className="mx-auto mt-14 max-w-6xl px-4">
        <h2 className="mb-5 font-display text-2xl font-bold md:text-4xl">{t('الأكثر رواجاً', 'Trending now')}</h2>
        <ProductGrid items={trending.data?.items} isLoading={trending.isLoading} isError={trending.isError} refetch={trending.refetch} />
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4">
        <div className="grid gap-px overflow-hidden rounded-[2rem] bg-border md:grid-cols-[1.4fr_1fr_1fr]">
          {[
            { i: Truck, n: '01', a: 'توصيل ودفع عند الاستلام', b: 'Delivery, pay on arrival', ad: 'اطلب من البيت وادفع نقداً عند وصول طلبك.', bd: 'Order from home and pay cash when it arrives.' },
            { i: ShieldCheck, n: '02', a: 'تتبع طلبك برقم هاتفك', b: 'Track with your phone', ad: 'لا حاجة لحساب. رقم هاتفك يكفي لمعرفة حالة طلبك.', bd: 'No account needed. Your phone number shows your order status.' },
            { i: Gift, n: '03', a: 'نقاط مكافآت', b: 'Reward points', ad: 'كل طلب مكتمل يجمع لك نقاطاً.', bd: 'Every completed order earns you points.' },
          ].map((f) => (
            <div key={f.n} className="bg-card p-6">
              <div className="flex items-center justify-between">
                <f.i size={24} />
                <span className="font-mono text-xs text-accent">{f.n}</span>
              </div>
              <h3 className="mt-6 font-display text-lg font-bold">{t(f.a, f.b)}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{t(f.ad, f.bd)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4">
        <h2 className="mb-5 font-display text-2xl font-bold md:text-4xl">{t('مختارات الفريق', 'Staff picks')}</h2>
        <ProductGrid items={featured.data?.items} isLoading={featured.isLoading} isError={featured.isError} refetch={featured.refetch} />
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4">
        <div className="flex flex-col items-start justify-between gap-5 rounded-[2rem] bg-primary p-8 text-primary-foreground md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-3xl font-bold md:text-4xl">{t('محتار بين خيارين؟', 'Torn between two?')}</h2>
            <p className="mt-1 opacity-75">{t('راسلنا على واتساب ونساعدك تختار الأنسب لميزانيتك.', 'Message us on WhatsApp and we will help match your budget.')}</p>
          </div>
          <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className={btnDark} data-testid="link-cta-whatsapp">
            <FaWhatsapp size={18} /> {t('تواصل عبر واتساب', 'Chat on WhatsApp')}
          </a>
        </div>
        <p className="mt-4 text-center text-xs text-muted-foreground">{t('المنتجات المعروضة بيانات تجريبية مبدئية.', 'Products shown are starter sample data.')}</p>
      </section>
    </Shell>
  );
}
