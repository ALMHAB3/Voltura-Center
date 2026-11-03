import { Link } from 'wouter';
import { motion } from 'framer-motion';
import { ArrowLeft, ArrowUpLeft, Truck, PackageSearch, CreditCard, Headphones, Keyboard, Mouse, Monitor, Gamepad2, LampDesk } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { useListCategories, useListBrands, useListProducts } from '@workspace/api-client-react';
import { Shell } from '@/components/shell';
import { ProductGrid } from '@/components/product-card';
import { WA_LINK } from '@/lib/i18n';
import { btnDark, btnPrimary, useSeo } from '@/lib/util';

const categoryIcons = [Headphones, Mouse, Keyboard, Gamepad2, LampDesk, Monitor];

export default function Home() {
  useSeo('الرئيسية', 'فولتورا سنتر، وجهتك في ليبيا لملحقات الألعاب وتجهيزات المكتب. اطلب بسهولة وادفع بالدينار الليبي.', `${window.location.origin}${import.meta.env.BASE_URL}images/hero.webp`);
  const cats = useListCategories();
  const brands = useListBrands();
  const trending = useListProducts({ trending: true, limit: 8 });
  const featured = useListProducts({ sort: 'featured', limit: 4 });
  const brandNames = brands.data?.map((b) => b.name) ?? [];

  return (
    <Shell>
      <section className="mx-auto max-w-6xl px-4 pt-4 md:pt-8">
        <div className="home-hero relative isolate overflow-hidden rounded-[1.8rem] md:rounded-[2.5rem]">
          <img src={`${import.meta.env.BASE_URL}images/hero.webp`} alt="" width={1400} height={1400} fetchPriority="high" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-[.22] mix-blend-multiply" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#f5b09a]/70 via-transparent to-white/20" />
          <div className="flex min-h-[31rem] flex-col items-center justify-center px-6 py-10 text-center md:min-h-[35rem] md:items-start md:px-16 md:text-right">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-5 rounded-full border border-white/80 bg-white/65 px-4 py-2 text-xs font-bold text-slate-700">
              تشكيلتك تبدأ من هنا
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: .08 }} className="font-display text-[2.75rem] font-bold leading-[1.12] tracking-tight text-[#171a20] md:max-w-2xl md:text-7xl">
              مكتبك، بطريقتك.
              <span className="block text-primary">أداء يليق بك.</span>
            </motion.h1>
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .2 }} className="mt-5 max-w-lg text-base leading-8 text-slate-700 md:text-lg">
              كل ما تحتاجه لتجهيز مساحة لعب وعمل متكاملة، من العلامات التي تثق بها وبأسعار بالدينار الليبي.
            </motion.p>
            <div className="mt-7 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
              <Link href="/store" className={`${btnPrimary} justify-center px-8`} data-testid="link-hero-store">
                اكتشف التشكيلة <ArrowLeft size={18} />
              </Link>
              <Link href="/store?sort=featured" className="inline-flex h-12 items-center justify-center rounded-full border border-white bg-white/80 px-7 text-sm font-bold shadow-sm transition hover:bg-white" data-testid="link-hero-featured">
                العروض المختارة <ArrowUpLeft size={17} />
              </Link>
            </div>
            <div className="mt-9 flex items-center gap-2 text-xs font-semibold text-slate-600">
              <span className="h-1.5 w-8 rounded-full bg-primary" /><span className="h-1.5 w-1.5 rounded-full bg-slate-400/50" /><span className="h-1.5 w-1.5 rounded-full bg-slate-400/50" />
              مختارات فولتورا سنتر
            </div>
          </div>
          <div className="absolute bottom-5 left-5 hidden h-20 w-20 rotate-12 items-center justify-center rounded-[1.6rem] bg-white/55 text-primary shadow-sm backdrop-blur md:flex"><Gamepad2 size={34} /></div>
        </div>
      </section>

      <section className="mx-auto mt-12 max-w-6xl px-4 md:mt-16">
        <div className="mb-5 flex items-end justify-between border-b border-border pb-4">
          <div><span className="mb-2 block h-1 w-8 rounded-full bg-primary" /><h2 className="font-display text-2xl font-semibold md:text-3xl">الأقسام</h2><p className="mt-1 text-sm text-muted-foreground">تسوّق حسب القسم</p></div>
          <Link href="/store" className="mb-1 flex items-center gap-1 text-sm font-bold text-primary">كل المنتجات <ArrowLeft size={16} /></Link>
        </div>
        <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2">
          {cats.isLoading && Array.from({ length: 5 }).map((_, i) => <div key={i} className="skel h-36 min-w-[8.5rem] flex-1" />)}
          {cats.isError && <button onClick={() => cats.refetch()} className={btnDark}>تعذّر تحميل الأقسام — أعد المحاولة</button>}
          {cats.data?.map((category, i) => {
            const Icon = categoryIcons[i % categoryIcons.length];
            return <Link key={category.id} href={`/store?category=${category.id}`} data-testid={`link-category-${category.slug}`} className="group flex min-w-[8.5rem] flex-1 flex-col items-center justify-center gap-4 rounded-2xl border border-card-border bg-card p-4 shadow-sm transition hover:-translate-y-1 hover:border-primary/40">
              <Icon size={39} strokeWidth={1.5} className="text-foreground transition group-hover:text-primary" />
              <span className="text-center text-sm font-semibold">{category.nameArabic}</span>
            </Link>;
          })}
        </div>
      </section>

      {brandNames.length > 0 && <div className="mt-12 overflow-hidden border-y border-border bg-white/50 py-4" dir="ltr" aria-label="العلامات التجارية">
        <div className="marquee-track gap-12">{[...brandNames, ...brandNames, ...brandNames, ...brandNames].map((brand, i) => <span key={`${brand}-${i}`} className="flex items-center gap-12 font-display text-xl font-semibold text-foreground/55">{brand}<span className="h-1.5 w-1.5 rounded-full bg-primary" /></span>)}</div>
      </div>}

      <section className="mx-auto mt-12 max-w-6xl px-4 md:mt-16" data-testid="section-trending">
        <SectionHeading title="الأكثر رواجاً" subtitle="اختيارات مميزة من مجتمع فولتورا" href="/store?trending=true" />
        <ProductGrid items={trending.data?.items} isLoading={trending.isLoading} isError={trending.isError} refetch={trending.refetch} />
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4 md:mt-20" data-testid="section-staff-picks">
        <SectionHeading title="وصل حديثاً" subtitle="إصدارات جديدة تستحق مكاناً على مكتبك" href="/store?sort=newest" />
        <ProductGrid items={featured.data?.items} isLoading={featured.isLoading} isError={featured.isError} refetch={featured.refetch} />
      </section>

      <section className="mx-auto mt-14 max-w-6xl px-4">
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { icon: Truck, title: 'توصيل إلى باب بيتك', text: 'اطلب من مكانك وسنوصل طلبك إلى منطقتك.' },
            { icon: PackageSearch, title: 'تتبّع طلبك بسهولة', text: 'من دون حساب؛ استخدم رقم هاتفك أو رقم الطلب.' },
            { icon: CreditCard, title: 'الدفع كما تفضّل', text: 'ادفع نقداً عند الاستلام أو بالتحويل المصرفي.' },
          ].map(({ icon: Icon, title, text }, i) => <article key={title} className="rounded-2xl border border-card-border bg-card p-5 shadow-sm">
            <div className="flex items-center justify-between"><Icon size={25} className="text-primary" /><span className="font-mono text-xs text-muted-foreground">0{i + 1}</span></div>
            <h3 className="mt-6 font-display text-lg font-bold">{title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
          </article>)}
        </div>
      </section>
      <section className="mx-auto mt-12 max-w-6xl px-4 md:mt-16">
        <div className="flex flex-col items-start justify-between gap-5 rounded-[1.8rem] bg-[#1d222b] p-7 text-white md:flex-row md:items-center md:px-10">
          <div><h2 className="font-display text-2xl font-bold md:text-3xl">تحتاج مساعدة في الاختيار؟</h2><p className="mt-2 text-sm leading-6 text-white/65">فريقنا يساعدك في اختيار القطعة المناسبة لتجهيزتك وميزانيتك.</p></div>
          <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className={`${btnPrimary} shrink-0`} data-testid="link-cta-whatsapp"><FaWhatsapp size={18} /> تواصل عبر واتساب</a>
        </div>
      </section>
    </Shell>
  );
}

function SectionHeading({ title, subtitle, href }: { title: string; subtitle: string; href: string }) {
  return <div className="mb-5 flex items-end justify-between border-b border-border pb-4">
    <div><span className="mb-2 block h-1 w-8 rounded-full bg-primary" /><h2 className="font-display text-2xl font-semibold md:text-3xl">{title}</h2><p className="mt-1 text-sm text-muted-foreground">{subtitle}</p></div>
    <Link href={href} className="mb-1 flex items-center gap-1 text-sm font-bold text-primary">اكتشف المزيد <ArrowLeft size={16} /></Link>
  </div>;
}
