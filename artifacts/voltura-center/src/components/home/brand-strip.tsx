import { useRef } from 'react';
import { Link } from 'wouter';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Brand } from '@workspace/api-client-react';
import { img } from '@/lib/i18n';

/** Horizontal, scroll-snapping brand cards: logo when the admin uploaded one, name always. */
export function BrandStrip({ brands }: { brands: Brand[] }) {
  const track = useRef<HTMLDivElement>(null);
  // In RTL, "next" content sits to the left (negative scroll).
  const scroll = (dir: 1 | -1) => track.current?.scrollBy({ left: -dir * track.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className="relative">
      <div className="absolute -top-14 end-0 hidden gap-2 md:flex">
        <button type="button" onClick={() => scroll(-1)} aria-label="الماركات السابقة" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card transition hover:border-foreground"><ChevronRight size={18} /></button>
        <button type="button" onClick={() => scroll(1)} aria-label="الماركات التالية" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-border bg-card transition hover:border-foreground"><ChevronLeft size={18} /></button>
      </div>
      <div ref={track} className="no-scrollbar -mx-4 flex snap-x gap-3 overflow-x-auto scroll-smooth px-4 pb-2 md:mx-0 md:px-0">
        {brands.map((b) => {
          const logo = img(b.logoUrl);
          return (
            <Link
              key={b.id}
              href={`/store?brand=${b.id}`}
              data-testid={`link-brand-${b.slug}`}
              className="flex w-36 shrink-0 snap-start flex-col items-center gap-3 rounded-xl border border-card-border bg-card p-3 shadow-[var(--shadow-card)] transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)] md:w-44"
            >
              <span className="flex h-16 w-full items-center justify-center rounded-lg bg-muted p-2">
                {logo
                  ? <img src={logo} alt={b.name} loading="lazy" decoding="async" className="max-h-12 max-w-full object-contain" />
                  : <span className="font-display text-lg text-muted-foreground" dir="ltr" aria-hidden="true">{b.name}</span>}
              </span>
              <span className="text-sm font-bold" dir="ltr">{b.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
