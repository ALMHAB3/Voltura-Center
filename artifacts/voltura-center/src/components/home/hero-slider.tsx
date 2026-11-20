import { useCallback, useEffect, useState } from 'react';
import { Link } from 'wouter';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import type { HeroSlide } from '@workspace/api-client-react';
import { img, WA_LINK } from '@/lib/i18n';

const frame = 'relative aspect-[4/3] overflow-hidden rounded-2xl bg-secondary text-secondary-foreground md:aspect-[2/1]';
const shade = 'absolute inset-0 bg-gradient-to-t from-secondary via-secondary/50 to-transparent md:bg-gradient-to-l';

function SlideLink({ href, children, className }: { href: string; children: React.ReactNode; className: string }) {
  return href.startsWith('/')
    ? <Link href={href} className={className}>{children}</Link>
    : <a href={href} target="_blank" rel="noopener noreferrer" className={className}>{children}</a>;
}

const cta = 'inline-flex h-11 w-fit items-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground shadow-[var(--shadow-primary)] transition hover:brightness-95';

/** Built-in banner shown until the admin adds slides. */
export function FallbackHero() {
  return (
    <div className={frame}>
      <img src={`${import.meta.env.BASE_URL}images/hero.webp`} alt="" width={1400} height={1400} fetchPriority="high" className="absolute inset-0 h-full w-full object-cover opacity-50" />
      <div className={shade} />
      <div className="relative flex h-full flex-col justify-end gap-3 p-6 md:max-w-xl md:justify-center md:p-10">
        <span className="w-fit rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">التوصيل داخل ليبيا</span>
        <h1 className="font-display text-4xl leading-[1.1] md:text-6xl">طوّر <span className="text-primary">مكتبك.</span></h1>
        <p className="max-w-md text-sm text-secondary-foreground/80 md:text-base">سماعات وماوسات ولوحات مفاتيح وكل ما يكمّل تجهيزات ألعابك. اختر بثقة وادفع عند الاستلام.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/store" className={cta} data-testid="link-hero-store">تسوّق الآن <ArrowLeft size={17} /></Link>
          <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-lg border border-secondary-foreground/30 px-5 text-sm font-bold" data-testid="link-hero-whatsapp">
            <FaWhatsapp size={18} /> اسألنا
          </a>
        </div>
      </div>
    </div>
  );
}

function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
}

export function HeroSlider({ slides }: { slides: HeroSlide[] }) {
  const [viewport, embla] = useEmblaCarousel({ direction: 'rtl', loop: slides.length > 1 });
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false); // hover/focus: resumes when the pointer leaves
  const [stopped, setStopped] = useState(false); // shopper touched the slider or pressed pause

  useEffect(() => {
    if (!embla) return;
    const onSelect = () => setIndex(embla.selectedScrollSnap());
    embla.on('select', onSelect);
    return () => { embla.off('select', onSelect); };
  }, [embla]);

  useEffect(() => {
    if (!embla || paused || stopped || slides.length < 2 || prefersReducedMotion()) return;
    const timer = window.setInterval(() => embla.scrollNext(), 6000);
    return () => window.clearInterval(timer);
  }, [embla, paused, stopped, slides.length]);

  const go = useCallback((i: number) => embla?.scrollTo(i), [embla]);

  return (
    <section
      aria-roledescription="carousel"
      aria-label="العروض الرئيسية"
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div ref={viewport} className="overflow-hidden rounded-2xl" dir="rtl" onPointerDown={() => setStopped(true)}>
        <div className="flex">
          {slides.map((slide, i) => {
            const src = img(slide.imageUrl);
            const Heading = i === 0 ? 'h1' : 'h2';
            return (
              <div key={slide.id} className="min-w-0 flex-[0_0_100%]" role="group" aria-roledescription="slide" aria-label={`${i + 1} من ${slides.length}`}>
                <div className={frame}>
                  {src && (
                    <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover"
                      {...(i === 0 ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} />
                  )}
                  <div className={shade} />
                  <div className="relative flex h-full flex-col justify-end gap-3 p-6 pb-10 md:max-w-2xl md:justify-center md:px-20 md:py-10">
                    <Heading className="font-display text-3xl leading-[1.15] md:text-5xl">{slide.titleArabic}</Heading>
                    {slide.subtitleArabic && <p className="max-w-md text-sm text-secondary-foreground/85 md:text-base">{slide.subtitleArabic}</p>}
                    {slide.linkUrl && (
                      <SlideLink href={slide.linkUrl} className={cta}>
                        {slide.ctaLabelArabic || 'تسوّق الآن'} <ArrowLeft size={17} />
                      </SlideLink>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {slides.length > 1 && (
        <>
          <button type="button" onClick={() => embla?.scrollPrev()} aria-label="الشريحة السابقة"
            className="absolute start-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card/85 text-foreground shadow-md transition hover:bg-card md:flex">
            <ChevronRight size={20} />
          </button>
          <button type="button" onClick={() => embla?.scrollNext()} aria-label="الشريحة التالية"
            className="absolute end-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-card/85 text-foreground shadow-md transition hover:bg-card md:flex">
            <ChevronLeft size={20} />
          </button>
          <button type="button" onClick={() => setStopped((v) => !v)} aria-label={stopped ? 'تشغيل التلقائي' : 'إيقاف التشغيل التلقائي'}
            className="absolute bottom-2 end-3 z-10 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-card/85 text-foreground shadow-md transition hover:bg-card">
            {stopped ? <Play size={14} /> : <Pause size={14} />}
          </button>
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {slides.map((s, i) => (
              <button key={s.id} type="button" onClick={() => go(i)} aria-label={`الشريحة ${i + 1}`} aria-current={i === index}
                className={`h-2 cursor-pointer rounded-full transition-all ${i === index ? 'w-7 bg-primary' : 'w-2 bg-secondary-foreground/50'}`} />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
