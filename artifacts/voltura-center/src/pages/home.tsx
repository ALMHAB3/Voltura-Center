import { Link } from 'wouter';
import { ArrowLeft, Store } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { useListBrands, useListCategories, useListHeroSlides, useListProducts, type Product } from '@workspace/api-client-react';
import { Shell } from '@/components/shell';
import { ProductGrid } from '@/components/product-card';
import { SectionHeader } from '@/components/section-header';
import { AnnouncementTicker } from '@/components/announcement-ticker';
import { FallbackHero, HeroSlider } from '@/components/home/hero-slider';
import { CategoryTiles } from '@/components/home/category-tiles';
import { BrandStrip } from '@/components/home/brand-strip';
import { TrustGrid } from '@/components/home/trust-grid';
import { WA_LINK } from '@/lib/i18n';
import { useSeo } from '@/lib/util';

/** Discounted products (effective price below base), original order, at most n. */
export function pickOffers(items: Product[], n = 8): Product[] {
  return items.filter((p) => p.basePrice > p.price).slice(0, n);
}

const section = 'mx-auto mt-14 max-w-7xl px-4 md:mt-16';

export default function Home() {
  useSeo(
    'الرئيسية',
    'فولتورا سنتر: وجهتك في ليبيا لملحقات الألعاب وتجهيزات المكتب. الدفع عند الاستلام.',
    `${window.location.origin}${import.meta.env.BASE_URL}images/hero.webp`,
  );
  const slides = useListHeroSlides();
  const cats = useListCategories();
  const brands = useListBrands();
  const pool = useListProducts({ sort: 'featured', limit: 24 });
  const trending = useListProducts({ trending: true, limit: 8 });
  const featured = useListProducts({ sort: 'featured', limit: 8 });
  const offers = pickOffers(pool.data?.items ?? []);
  const slideList = slides.data ?? [];

  return (
    <Shell>
      <section className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)] gap-3 px-4 pt-4 md:grid-cols-[minmax(0,1fr)_17rem] md:gap-4 md:pt-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        {slides.isLoading
          ? <div className="skel aspect-[4/3] md:aspect-[2/1]" />
          : slideList.length ? <HeroSlider slides={slideList} /> : <FallbackHero />}
        <CategoryTiles categories={cats.data ?? []} loading={cats.isLoading} />
      </section>

      <div className="mt-6 md:mt-8">
        <AnnouncementTicker />
      </div>

      {offers.length > 0 && (
        <section className={section} aria-labelledby="offers-title" data-testid="section-offers">
          <SectionHeader id="offers-title" eyebrow="لفترة محدودة" title="العروض" href="/store" />
          <ProductGrid items={offers} isLoading={false} isError={false} refetch={pool.refetch} />
        </section>
      )}

      <section className={section} aria-labelledby="trending-title" data-testid="section-trending">
        <SectionHeader id="trending-title" eyebrow="يطلبها الجميع" title="الأكثر رواجاً" href="/store?trending=true" />
        <ProductGrid items={trending.data?.items} isLoading={trending.isLoading} isError={trending.isError} refetch={trending.refetch} />
      </section>

      {(brands.data?.length ?? 0) > 0 && (
        <section className={section} aria-labelledby="brands-title" data-testid="section-brands">
          <SectionHeader id="brands-title" eyebrow="علامات تجارية" title="الماركات لدينا" />
          <BrandStrip brands={brands.data!} />
        </section>
      )}

      <section className={section} aria-labelledby="picks-title" data-testid="section-staff-picks">
        <SectionHeader id="picks-title" eyebrow="مختارة لك" title="مختارات الفريق" href="/store" />
        <ProductGrid items={featured.data?.items} isLoading={featured.isLoading} isError={featured.isError} refetch={featured.refetch} />
        <div className="mt-8 flex justify-center">
          <Link href="/store" className="inline-flex h-12 items-center gap-2 rounded-lg bg-primary px-8 text-base font-bold text-primary-foreground shadow-[var(--shadow-primary)] transition hover:brightness-95" data-testid="link-go-store">
            <Store size={19} /> الذهاب إلى المتجر <ArrowLeft size={18} />
          </Link>
        </div>
      </section>

      <section className="mt-16 bg-muted/60 py-12" aria-label="لماذا فولتورا">
        <div className="mx-auto max-w-7xl px-4">
          <TrustGrid />
        </div>
      </section>

      <section className="mx-auto mt-14 max-w-7xl px-4">
        <div className="flex flex-col items-start justify-between gap-5 rounded-2xl bg-secondary p-8 text-secondary-foreground md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-2xl md:text-3xl">محتار بين خيارين؟</h2>
            <p className="mt-1 text-secondary-foreground/75">راسلنا على واتساب ونساعدك تختار الأنسب لميزانيتك.</p>
          </div>
          <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:brightness-95" data-testid="link-cta-whatsapp">
            <FaWhatsapp size={18} /> تواصل عبر واتساب
          </a>
        </div>
      </section>
    </Shell>
  );
}
