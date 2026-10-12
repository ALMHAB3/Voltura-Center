import { useEffect, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { motion } from 'framer-motion';
import { FaWhatsapp } from 'react-icons/fa';
import { Home, Store, Gift, ShoppingCart, PackageSearch, User, Phone } from 'lucide-react';
import { useLang, WA_LINK, PHONE } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { useIsAdmin } from '@/lib/admin-access';

const NAV = [
  { href: '/', icon: Home, ar: 'الرئيسية', en: 'Home', id: 'home' },
  { href: '/store', icon: Store, ar: 'المتجر', en: 'Store', id: 'store' },
  { href: '/rewards', icon: Gift, ar: 'المكافآت', en: 'Rewards', id: 'rewards' },
  { href: '/cart', icon: ShoppingCart, ar: 'السلة', en: 'Cart', id: 'cart' },
  { href: '/track', icon: PackageSearch, ar: 'تتبع الطلب', en: 'Track Order', id: 'track' },
  { href: '/account', icon: User, ar: 'حسابي', en: 'Account', id: 'account' },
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
  const { t } = useLang();
  const { count } = useCart();
  const [loc] = useLocation();
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Brand />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.id}
              href={n.href}
              data-testid={`link-header-${n.id}`}
              className={`rounded-full px-3.5 py-2 text-sm font-semibold transition hover:bg-muted ${loc === n.href ? 'bg-foreground text-background hover:bg-foreground' : ''}`}
            >
              {t(n.ar, n.en)}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/cart"
            data-testid="link-header-cart-count"
            className="relative flex h-9 w-9 items-center justify-center rounded-full bg-muted md:hidden"
            aria-label={t('السلة', 'Cart')}
          >
            <ShoppingCart size={17} />
            {count > 0 && (
              <span className="absolute -end-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-white">
                {count}
              </span>
            )}
          </Link>
          <LangSwitch />
        </div>
      </div>
    </header>
  );
}

function BottomNav() {
  const { t } = useLang();
  const { count } = useCart();
  const [loc] = useLocation();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/10 bg-foreground text-background"
      data-testid="nav-bottom"
    >
      <div className="mx-auto grid max-w-2xl grid-cols-6 px-1 pb-[env(safe-area-inset-bottom)]">
        {NAV.map((n) => {
          const active = n.href === '/' ? loc === '/' : loc === n.href || loc.startsWith(n.href + '/');
          const Icon = n.icon;
          return (
            <Link
              key={n.id}
              href={n.href}
              data-testid={`link-nav-${n.id}`}
              className="relative flex h-16 flex-col items-center justify-center gap-1"
            >
              {active && (
                <motion.span
                  layoutId="nav-active"
                  className="absolute top-0 h-[3px] w-8 rounded-b-full bg-primary"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
              <span className="relative">
                <Icon size={20} className={active ? 'text-primary' : 'opacity-60'} />
                {n.id === 'cart' && count > 0 && (
                  <motion.span
                    key={count}
                    initial={{ scale: 1.6 }}
                    animate={{ scale: 1 }}
                    className="absolute -end-2.5 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-white"
                  >
                    {count}
                  </motion.span>
                )}
              </span>
              <span className={`text-[10px] font-semibold leading-none ${active ? 'text-primary' : 'opacity-60'}`}>
                {t(n.ar, n.en)}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function WhatsAppFloat({ raised }: { raised?: boolean }) {
  const { t } = useLang();
  return (
    <a
      href={WA_LINK}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t('تواصل عبر واتساب', 'Chat on WhatsApp')}
      data-testid="link-whatsapp-float"
      className={`fixed end-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-110 active:scale-95 ${raised ? 'bottom-4' : 'bottom-24'}`}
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
    <div className="min-h-[100dvh] pb-24">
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
            <div className="font-mono text-xs tracking-widest text-primary">{t('الدفع والتوصيل', 'PAYMENT')}</div>
            <p>{t('الدفع عند الاستلام داخل ليبيا. المنتجات المعروضة حالياً بيانات تجريبية للبداية.', 'Cash on delivery across Libya. Listed products are starter sample data.')}</p>
            {isAdmin && (
              <Link href="/admin" className="inline-block pt-2 text-xs underline-offset-4 hover:underline" data-testid="link-footer-admin">
                {t('مساحة الإدارة', 'Manager workspace')}
              </Link>
            )}
          </div>
        </div>
      </footer>
      {loc !== '/checkout' && <WhatsAppFloat />}
      <BottomNav />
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
