import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { AnimatePresence, motion } from 'framer-motion';
import { FaWhatsapp } from 'react-icons/fa';
import { Home, Store, ShoppingCart, PackageSearch, Phone, Menu, X, Search, Moon, Sun } from 'lucide-react';
import { useLang, WA_LINK, PHONE } from '@/lib/i18n';
import { useListCategories } from '@workspace/api-client-react';
import { useCart } from '@/lib/cart';
import { useTheme } from '@/lib/theme';

const NAV = [
  { href: '/', icon: Home, ar: 'الرئيسية', en: 'Home', id: 'home' },
  { href: '/store', icon: Store, ar: 'المتجر', en: 'Store', id: 'store' },
  { href: '/cart', icon: ShoppingCart, ar: 'السلة', en: 'Cart', id: 'cart' },
  { href: '/track', icon: PackageSearch, ar: 'تتبع الطلب', en: 'Track Order', id: 'track' },
];

export function Brand({ size = 36 }: { size?: number }) {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5" data-testid="link-logo">
      <img src={`${import.meta.env.BASE_URL}logo.svg`} width={size} height={size} alt="Voltura" />
      <span className="font-display text-lg leading-none tracking-tight" dir="ltr">
        VOLTURA<span className="block font-mono text-[9px] font-medium tracking-[0.35em] text-muted-foreground">CENTER</span>
      </span>
    </Link>
  );
}

function SearchForm({ className = '', id }: { className?: string; id: string }) {
  const [, navigate] = useLocation();
  const [q, setQ] = useState('');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = q.trim();
    if (value) navigate(`/store?q=${encodeURIComponent(value)}`);
  };
  return (
    <form role="search" onSubmit={submit} className={`relative ${className}`}>
      <label htmlFor={id} className="sr-only">ابحث عن منتج</label>
      <input
        id={id}
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="ابحث عن منتج…"
        className="h-11 w-full rounded-full border border-input bg-card ps-4 pe-11 text-sm outline-none transition placeholder:text-muted-foreground focus:border-foreground focus:ring-2 focus:ring-ring/15"
      />
      <button type="submit" aria-label="بحث" className="absolute end-1.5 top-1.5 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-muted-foreground hover:text-foreground">
        <Search size={17} />
      </button>
    </form>
  );
}

function ThemeButton({ className = '' }: { className?: string }) {
  const { theme, toggle } = useTheme();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="تبديل الوضع الداكن"
      aria-pressed={theme === 'dark'}
      data-testid="button-theme"
      className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition hover:bg-muted ${className}`}
    >
      {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  );
}

function CartLink({ withLabel = false }: { withLabel?: boolean }) {
  const { count } = useCart();
  return (
    <Link
      href="/cart"
      data-testid="link-header-cart-count"
      aria-label={`السلة${count ? ` (${count})` : ''}`}
      className="relative flex flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1 text-muted-foreground transition hover:text-foreground"
    >
      <ShoppingCart size={20} />
      {withLabel && <span className="text-[11px]">السلة</span>}
      {count > 0 && (
        <span className="absolute -top-1 end-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-accent-foreground">
          {count}
        </span>
      )}
    </Link>
  );
}

function Header() {
  const { t, lang } = useLang();
  const { count } = useCart();
  const cats = useListCategories();
  const [loc] = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const slide = lang === 'ar' ? '100%' : '-100%';

  // Close after navigating, on Escape, and lock page scroll while the menu is open.
  useEffect(() => { setMenuOpen(false); }, [loc]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMenuOpen(false); menuButton.current?.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previous; };
  }, [menuOpen]);

  const isActive = (href: string) => (href === '/' ? loc === '/' : loc === href || loc.startsWith(href + '/'));

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur-md">
        <nav aria-label="روابط سريعة" className="hidden border-b border-border md:block">
          <div className="mx-auto flex h-9 max-w-7xl items-center gap-6 px-4 text-sm font-bold">
            {NAV.filter((n) => n.id !== 'cart').map((n) => (
              <Link key={n.id} href={n.href} className={isActive(n.href) ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'}>
                {t(n.ar, n.en)}
              </Link>
            ))}
          </div>
        </nav>
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 md:h-[4.5rem] md:gap-6">
          <Brand />
          {loc !== '/store' ? <SearchForm id="search-desktop" className="hidden max-w-xl flex-1 md:block" /> : <div className="hidden flex-1 md:block" />}
          <div className="ms-auto flex items-center gap-1 md:gap-3">
            <ThemeButton className="hidden md:flex" />
            <Link href="/track" className="hidden flex-col items-center gap-0.5 rounded-lg px-2 py-1 text-muted-foreground transition hover:text-foreground md:flex">
              <PackageSearch size={20} /><span className="text-[11px]">تتبع الطلب</span>
            </Link>
            <span className="hidden md:block"><CartLink withLabel /></span>
            <span className="md:hidden"><CartLink /></span>
            <Link href="/store" className="hidden h-10 items-center rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground shadow-[var(--shadow-primary)] transition hover:brightness-95 md:inline-flex">
              المتجر
            </Link>
            <button
              ref={menuButton}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t('فتح القائمة', 'Open menu')}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              data-testid="button-menu"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition hover:bg-muted active:scale-95 md:hidden"
            >
              <Menu size={22} />
            </button>
          </div>
        </div>
        {/* The store page has its own search bar. */}
        {loc !== '/store' && (
          <div className="px-4 pb-3 md:hidden">
            <SearchForm id="search-mobile" />
          </div>
        )}
      </header>
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            key="mobile-menu"
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label={t('القائمة الرئيسية', 'Main menu')}
            className="fixed inset-0 z-[60]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="absolute inset-0 bg-secondary/70" onClick={() => setMenuOpen(false)} data-testid="menu-overlay" />
            <motion.aside
              className="absolute inset-y-0 start-0 flex w-[85%] max-w-sm flex-col overflow-y-auto bg-card text-card-foreground shadow-2xl"
              initial={{ x: slide }}
              animate={{ x: 0 }}
              exit={{ x: slide }}
              transition={{ type: 'tween', duration: 0.25 }}
            >
              <div className="flex items-center justify-between border-b border-border p-4">
                <Brand size={32} />
                <button
                  ref={closeButton}
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label={t('إغلاق القائمة', 'Close menu')}
                  data-testid="button-menu-close"
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-muted transition active:scale-95"
                >
                  <X size={20} />
                </button>
              </div>
              <nav className="space-y-1 px-3 py-3">
                {NAV.map((n) => {
                  const Icon = n.icon;
                  return (
                    <Link
                      key={n.id}
                      href={n.href}
                      data-testid={`link-menu-${n.id}`}
                      className={`flex items-center gap-3 rounded-lg px-4 py-3.5 text-base font-bold transition ${isActive(n.href) ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                    >
                      <Icon size={20} />
                      <span className="flex-1">{t(n.ar, n.en)}</span>
                      {n.id === 'cart' && count > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 font-mono text-xs font-bold text-accent-foreground">{count}</span>
                      )}
                    </Link>
                  );
                })}
              </nav>
              {cats.data && cats.data.length > 0 && (
                <div className="mx-4 my-2 space-y-3 border-t border-border pt-4">
                  <div className="text-xs font-bold text-accent-ink">{t('الأقسام', 'CATEGORIES')}</div>
                  <div className="flex flex-wrap gap-2">
                    {cats.data.map((c) => (
                      <Link
                        key={c.id}
                        href={`/store?category=${c.id}`}
                        data-testid={`link-menu-category-${c.slug}`}
                        className="rounded-full bg-muted px-3.5 py-2 text-sm font-bold transition hover:bg-secondary hover:text-secondary-foreground"
                      >
                        {lang === 'ar' ? c.nameArabic : c.nameEnglish}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              <div className="mx-4 my-2 flex items-center justify-between border-t border-border pt-4 text-sm font-bold">
                <span>الوضع الداكن</span>
                <ThemeButton className="bg-muted" />
              </div>
              <div className="mx-4 my-2 space-y-3 border-t border-border pt-4 text-sm">
                <div className="text-xs font-bold text-accent-ink">{t('تواصل معنا', 'CONTACT US')}</div>
                <a href={`tel:${PHONE}`} className="flex items-center gap-2 font-mono" dir="ltr" data-testid="link-menu-phone"><Phone size={16} /> {PHONE}</a>
                <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2" data-testid="link-menu-whatsapp"><FaWhatsapp size={16} /> {t('تواصل عبر واتساب', 'Chat on WhatsApp')}</a>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export function WhatsAppFloat({ lifted = false }: { lifted?: boolean }) {
  const { t } = useLang();
  return (
    <a
      href={WA_LINK}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('تواصل عبر واتساب', 'Chat on WhatsApp')}
      data-testid="link-whatsapp-float"
      className={`fixed end-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-110 active:scale-95 ${lifted ? 'bottom-24 md:bottom-5' : 'bottom-5'}`}
    >
      <span className="absolute inset-0 animate-ping rounded-full bg-[#25D366]/40 [animation-duration:2.5s] motion-reduce:hidden" />
      <FaWhatsapp size={28} className="relative" />
    </a>
  );
}

function Footer() {
  const { t } = useLang();
  const linkCls = 'text-secondary-foreground/75 transition hover:text-primary';
  return (
    <footer className="mt-20 bg-secondary text-secondary-foreground">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <div className="font-display text-2xl" dir="ltr">VOLTURA CENTER</div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-secondary-foreground/70">
            {t('وجهتك في ليبيا لملحقات الألعاب وتجهيز المكتب. اختر ترقيتك التالية بثقة.', 'Libya\'s destination for gaming peripherals and desk setups. Pick your next upgrade with confidence.')}
          </p>
          <div className="mt-5 flex gap-3">
            <a href={WA_LINK} target="_blank" rel="noopener noreferrer" aria-label="واتساب" data-testid="link-footer-whatsapp"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:brightness-95">
              <FaWhatsapp size={19} />
            </a>
            <a href={`tel:${PHONE}`} aria-label="اتصل بنا"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground transition hover:brightness-95">
              <Phone size={18} />
            </a>
          </div>
        </div>
        <nav aria-label="روابط" className="space-y-3 text-sm">
          <div className="text-xs font-bold text-primary">{t('روابط', 'LINKS')}</div>
          <Link href="/store" className={`block ${linkCls}`}>المتجر</Link>
          <Link href="/track" className={`block ${linkCls}`}>تتبع الطلب</Link>
          <Link href="/cart" className={`block ${linkCls}`}>السلة</Link>
        </nav>
        <div className="space-y-3 text-sm">
          <div className="text-xs font-bold text-primary">{t('تواصل', 'CONTACT')}</div>
          <a href={`tel:${PHONE}`} className={`flex items-center gap-2 font-mono ${linkCls}`} data-testid="link-contact-phone" dir="ltr">
            <Phone size={16} /> {PHONE}
          </a>
          <p className="text-secondary-foreground/70">{t('التوصيل داخل ليبيا. الدفع عند الاستلام أو بالتحويل المصرفي.', 'Delivery across Libya. Pay on delivery or by bank transfer.')}</p>
        </div>
      </div>
      <div className="border-t border-secondary-foreground/10">
        <p className="mx-auto max-w-7xl px-4 py-5 text-xs text-secondary-foreground/60">© {new Date().getFullYear()} Voltura Center. جميع الحقوق محفوظة.</p>
      </div>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const [loc] = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc]);
  return (
    <div className="flex min-h-[100dvh] flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      {loc !== '/checkout' && <WhatsAppFloat lifted={loc.startsWith('/product/')} />}
    </div>
  );
}

export function PageTitle({ eyebrow, title, sub }: { eyebrow?: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-6">
      {eyebrow && <div className="mb-1 text-xs font-bold text-accent-ink">{eyebrow}</div>}
      <h1 className="font-display text-3xl leading-tight md:text-4xl">{title}</h1>
      <span className="mt-3 block h-1 w-12 rounded-full bg-accent-ink dark:bg-primary" aria-hidden="true" />
      {sub && <p className="mt-3 max-w-xl text-muted-foreground">{sub}</p>}
    </div>
  );
}
