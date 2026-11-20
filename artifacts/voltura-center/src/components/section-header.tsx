import { Link } from 'wouter';
import { ArrowLeft } from 'lucide-react';

/** Reference-style section heading: small colored eyebrow, heavy title, short underline, "عرض الكل" link. */
export function SectionHeader({ eyebrow, title, href, linkLabel = 'عرض الكل', id }: {
  eyebrow: string;
  title: string;
  href?: string;
  linkLabel?: string;
  id?: string;
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 md:mb-8">
      <div>
        <div className="mb-1 text-xs font-bold text-accent-ink">{eyebrow}</div>
        <h2 id={id} className="font-display text-2xl leading-tight md:text-3xl">{title}</h2>
        <span className="mt-3 block h-1 w-12 rounded-full bg-accent-ink dark:bg-primary" aria-hidden="true" />
      </div>
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 pb-4 text-sm font-bold text-accent-ink hover:underline">
          {linkLabel} <ArrowLeft size={15} className="ltr:-scale-x-100" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
