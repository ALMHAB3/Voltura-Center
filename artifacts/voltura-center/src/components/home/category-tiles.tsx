import { Link } from 'wouter';
import { ArrowLeft, LayoutGrid } from 'lucide-react';
import type { Category } from '@workspace/api-client-react';

const tile = 'group flex items-center gap-3 rounded-xl bg-secondary px-4 text-secondary-foreground transition hover:-translate-y-0.5 hover:shadow-[var(--shadow-card-hover)]';
const icon = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary-foreground/10 text-primary transition group-hover:bg-primary group-hover:text-primary-foreground';

/** Desktop: vertical column beside the banner. Mobile: horizontal scrolling row of every category. */
export function CategoryTiles({ categories, loading }: { categories: Category[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex gap-2.5 md:flex-col">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skel h-16 min-w-36 flex-1 md:min-w-0" />)}
      </div>
    );
  }
  if (!categories.length) return null;
  return (
    <nav aria-label="الأقسام" className="flex flex-col">
      <div className="no-scrollbar -mx-4 flex snap-x gap-2.5 overflow-x-auto px-4 md:mx-0 md:flex-1 md:flex-col md:overflow-visible md:px-0">
        {categories.map((c, i) => (
          <Link
            key={c.id}
            href={`/store?category=${c.id}`}
            data-testid={`link-category-${c.slug}`}
            className={`${tile} h-16 min-w-40 shrink-0 snap-start md:min-w-0 md:flex-1 ${i >= 4 ? 'md:hidden' : ''}`}
          >
            <span className={icon}><LayoutGrid size={18} /></span>
            <span className="text-base font-bold">{c.nameArabic}</span>
          </Link>
        ))}
      </div>
      <Link href="/store" className="mt-3 hidden items-center justify-center gap-1 text-sm font-bold text-muted-foreground hover:text-foreground md:flex" data-testid="link-all-products">
        كل الأقسام <ArrowLeft size={15} />
      </Link>
    </nav>
  );
}
