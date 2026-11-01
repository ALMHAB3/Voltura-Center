import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { AnimatePresence, motion } from 'framer-motion';
import { FaWhatsapp } from 'react-icons/fa';
import { Home, Store, ShoppingCart, PackageSearch, Phone, Menu, X, LayoutDashboard } from 'lucide-react';
import { useLang, WA_LINK, PHONE } from '@/lib/i18n';
import { useListCategories } from '@workspace/api-client-react';
import { useCart } from '@/lib/cart';
import { useIsAdmin } from '@/lib/admin-access';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

const NAV = [
  { href: '/', icon: Home, ar: 'الرئيسية', en: 'Home', id: 'home' },
  { href: '/store', icon: Store, ar: 'المتجر', en: 'Store', id: 'store' },
  { href: '/cart', icon: ShoppingCart, ar: 'السلة', en: 'Cart', id: 'cart' },
  { href: '/track', icon: PackageSearch, ar: 'تتبع الطلب', en: 'Track Order', id: 'track' },
];

export function LangSwitch({ dark }: { dark?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <div
      dir="ltr"
      className={`relative flex h-9 rounded-full p-0.5 text-xs font-bold ${dark ? 'bg-white/10' : 'bg-foreground/8 bg-muted'}`}
      data-testid="switch-language"
    >
      {(['ar', 'en'] as const).map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          data-testid={`button-lang-${l}`}
          className="relative z-10 w-12 cursor-pointer rounded-full"
          aria-pressed={lang === l}
        >
          {lang === l && (
            <motion.span
              layoutId="lang-pill"
              className="absolute inset-0 -z-10 rounded-full bg-primary"
              transition={{ type: 'spring', stiffness: 500, damping: 35 }}
            />
          )}
          <span className={lang === l ? 'text-primary-foreground' : 'opacity-70'}>
            {l === 'ar' ? 'العربية' : 'EN'}
          </span>
        </button>
      ))}
    </div>
  );
}

export function Brand({ size = 36 }: { size?: number }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" data-testid="link-logo">
      <img src={`${import.meta.env.BASE_URL}logo.svg`} width={size} height={size} alt="Voltura" />
      <span className="font-display text-lg font-bold leading-none tracking-tight">
        VOLTURA<span className="block font-mono text-[9px] font-medium tracking-[0.35em] text-muted-foreground">CENTER</span>
      </span>
    </Link>
  );
}

function Header() {
  const { t, lang } = useLang();
  const { count } = useCart();
  const isAdmin = useIsAdmin();
  const cats = useListCategories();
  const [loc] = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const rtl = lang === 'ar';
  const slide = rtl ? '100%' : '-100%';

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

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-2.5">
            <button
              ref={menuButton}
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label={t('فتح القائمة', 'Open menu')}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              data-testid="button-menu"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-muted transition active:scale-95"
            >
              <Menu size={20} />
            </button>
            <Brand />
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/cart"
              data-testid="link-header-cart-count"
              className="relative flex h-10 w-10 items-center justify-center rounded-full bg-muted"
              aria-label={t('السلة', 'Cart')}
            >
              <ShoppingCart size={18} />
              {count > 0 && (
                <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-white">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>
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
            <div className="absolute inset-0 bg-black/60" onClick={() => setMenuOpen(false)} data-testid="menu-overlay" />
            <motion.aside
              className="absolute inset-y-0 start-0 flex w-[85%] max-w-sm flex-col overflow-y-auto bg-foreground text-background shadow-2xl"
              initial={{ x: slide }}
              animate={{ x: 0 }}
              exit={{ x: slide }}
              transition={{ type: 'tween', duration: 0.25 }}
            >
              <div className="flex items-center justify-between p-4">
                <div className="text-background [&_span]:text-background [&_span>span]:text-background/50"><Brand size={32} /></div>
                <button
                  ref={closeButton}
                  type="button"
                  onClick={() => setMenuOpen(false)}
                  aria-label={t('إغلاق القائمة', 'Close menu')}
                  data-testid="button-menu-close"
                  className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 transition active:scale-95"
                >
                  <X size={20} />
                </button>
              </div>
              <nav className="space-y-1 px-3 py-2">
                {NAV.map((n) => {
                  const active = n.href === '/' ? loc === '/' : loc === n.href || loc.startsWith(n.href + '/');
                  const Icon = n.icon;
                  return (
                    <Link
                      key={n.id}
                      href={n.href}
                      data-testid={`link-menu-${n.id}`}
                      className={`flex items-center gap-3 rounded-2xl px-4 py-3.5 text-base font-semibold transition ${active ? 'bg-primary text-primary-foreground' : 'hover:bg-white/10'}`}
                    >
                      <Icon size={20} />
                      <span className="flex-1">{t(n.ar, n.en)}</span>
                      {n.id === 'cart' && count > 0 && (
                        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 font-mono text-xs font-bold text-white">{count}</span>
                      )}
                    </Link>
                  );
                })}
              </nav>
              {cats.data && cats.data.length > 0 && (
                <div className="mx-4 my-3 space-y-3 border-t border-white/10 pt-4">
                  <div className="font-mono text-[11px] tracking-widest text-primary">{t('الفئات', 'CATEGORIES')}</div>
                  <div className="flex flex-wrap gap-2">
                    {cats.data.map((c) => (
                      <a
                        key={c.id}
                        href={`${basePath}/store?category=${c.id}`}
                        data-testid={`link-menu-category-${c.slug}`}
                        className="rounded-full bg-white/10 px-3.5 py-2 text-sm font-semibold transition hover:bg-white/20"
                      >
                        {lang === 'ar' ? c.nameArabic : c.nameEnglish}
                      </a>
                    ))}
                  </div>
                </div>
              )}
              <div className="mx-4 my-3 space-y-3 border-t border-white/10 pt-4 text-sm">
                <div className="font-mono text-[11px] tracking-widest text-primary">{t('تواصل معنا', 'CONTACT US')}</div>
                <a href={`tel:${PHONE}`} className="flex items-center gap-2 font-mono" dir="ltr" data-testid="link-menu-phone"><Phone size={16} /> {PHONE}</a>
                <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2" data-testid="link-menu-whatsapp"><FaWhatsapp size={16} /> {t('تواصل عبر واتساب', 'Chat on WhatsApp')}</a>
              </div>
              <div className="mx-4 flex items-center justify-between border-t border-white/10 py-4">
                <span className="text-sm text-background/70">{t('اللغة', 'Language')}</span>
                <LangSwitch dark />
              </div>
              {isAdmin && (
                <div className="mt-auto p-4">
                  <Link href="/admin" data-testid="link-menu-admin" className="flex items-center gap-2 text-xs text-background/50 hover:text-background">
                    <LayoutDashboard size={14} /> {t('لوحة الإدارة', 'Admin dashboard')}
                  </Link>
                </div>
              )}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

export function WhatsAppFloat() {
  const { t } = useLang();
  return (
    <a
      href={WA_LINK}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('تواصل عبر واتساب', 'Chat on WhatsApp')}
      data-testid="link-whatsapp-float"
      className={`fixed end-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-110 active:scale-95 bottom-5`}
    >
      <span className="absolute inset-0 animate-ping rounded-full bg-[#25D366]/40 [animation-duration:2.5s]" />
      <FaWhatsapp size={28} className="relative" />
    </a>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const isAdmin = useIsAdmin();
  const [loc] = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc]);
  return (
    <div className="min-h-[100dvh]">
      <Header />
      <main>{children}</main>
      <footer className="mt-20 bg-foreground text-background">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-3">
          <div>
            <div className="font-display text-2xl font-bold">VOLTURA CENTER</div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-background/60">
              {t('وجهتك في ليبيا لملحقات الألعاب وتجهيز المكتب. اختر ترقيتك التالية بثقة.', 'Libya\'s destination for gaming peripherals and desk setups. Pick your next upgrade with confidence.')}
            </p>
          </div>
          <div className="space-y-3 text-sm">
            <div className="font-mono text-xs tracking-widest text-primary">{t('تواصل', 'CONTACT')}</div>
            <a href={`tel:${PHONE}`} className="flex items-center gap-2 font-mono text-base" data-testid="link-contact-phone" dir="ltr">
              <Phone size={16} /> {PHONE}
            </a>
            <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2" data-testid="link-footer-whatsapp">
              <FaWhatsapp size={16} /> {t('واتساب', 'WhatsApp')}
            </a>
          </div>
          <div className="space-y-2 text-sm text-background/70">
            <div className="font-mono text-xs tracking-widest text-primary">{t('الدفع والتوصيل', 'PAYMENT & DELIVERY')}</div>
            <p>{t('التوصيل داخل ليبيا. الدفع عند الاستلام أو بالتحويل المصرفي.', 'Delivery across Libya. Pay on delivery or by bank transfer.')}</p>
            {isAdmin && (
              <Link href="/admin" className="inline-block pt-2 text-xs text-background/50 underline-offset-4 hover:underline" data-testid="link-footer-admin">
                {t('لوحة الإدارة', 'Admin dashboard')}
              </Link>
            )}
          </div>
        </div>
      </footer>
      {loc !== '/checkout' && <WhatsAppFloat />}
    </div>
  );
}

export function PageTitle({ eyebrow, title, sub }: { eyebrow?: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-6">
      {eyebrow && <div className="mb-2 font-mono text-[11px] font-bold tracking-[0.3em] text-accent">{eyebrow}</div>}
      <h1 className="font-display text-3xl font-bold md:text-5xl">{title}</h1>
      {sub && <p className="mt-2 max-w-xl text-muted-foreground">{sub}</p>}
    </div>
  );
}
