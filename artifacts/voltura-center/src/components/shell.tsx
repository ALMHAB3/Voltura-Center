import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useLocation } from 'wouter';
import { motion } from 'framer-motion';
import { FaFacebookF, FaInstagram, FaTiktok, FaWhatsapp } from 'react-icons/fa';
import { Menu, Phone, Search, ShoppingCart } from 'lucide-react';
import { NavDrawer } from '@/components/nav-drawer';
import { CartDrawer } from '@/components/cart-drawer';
import { useLang, WA_LINK, PHONE_INTL, SOCIAL, SITE_DOMAIN } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { useIsAdmin } from '@/lib/admin-access';
import { useAuth } from '@/lib/supabase-auth';

export function LangSwitch({ dark }: { dark?: boolean }) {
  const { lang, setLang } = useLang();
  return (
    <div
      dir="ltr"
      className={`relative flex h-9 rounded-full p-0.5 text-xs font-bold ${dark ? 'bg-white/10' : 'bg-ink/8 bg-muted'}`}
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
  const { t, isAr } = useLang();
  const { count } = useCart();
  const [loc, setLocation] = useLocation();
  const [menu, setMenu] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [term, setTerm] = useState('');
  const closeMenu = useCallback(() => setMenu(false), []);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const search = (e: FormEvent) => {
    e.preventDefault();
    const q = term.trim();
    const target = q ? `/store?q=${encodeURIComponent(q)}` : '/store';
    // The store page reads ?q= when it mounts, so a search made while already on /store needs a fresh load.
    if (loc === '/store') window.location.assign(`${import.meta.env.BASE_URL.replace(/\/$/, '')}${target}`);
    else setLocation(target);
  };
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      {/* Fixed physical layout: logo on the left, menu button always on the right (also in Arabic). */}
      <div dir="ltr" className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 md:flex-nowrap md:py-0 md:h-16">
        <Brand />
        <form onSubmit={search} dir={isAr ? 'rtl' : 'ltr'} role="search" className="relative order-3 basis-full md:order-none md:mx-auto md:basis-auto md:flex-1 md:max-w-md" data-testid="form-header-search">
          <Search size={16} className="pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder={t('ابحث عن كرت شاشة، معالج، ماوس...', 'Search GPUs, CPUs, mice...')}
            aria-label={t('بحث', 'Search')}
            className="h-10 w-full rounded-full border border-input bg-card ps-10 pe-4 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20"
            data-testid="input-header-search"
          />
        </form>
        <div className="ms-auto flex items-center gap-2 md:ms-0">
          <button
            onClick={() => setCartOpen(true)}
            data-testid="button-header-cart"
            className="relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-muted transition hover:bg-muted/70"
            aria-label={t('السلة', 'Cart')}
          >
            <ShoppingCart size={18} />
            {count > 0 && (
              <span data-testid="text-cart-badge" className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 font-mono text-[10px] font-bold text-white">
                {count}
              </span>
            )}
          </button>
          <LangSwitch dark />
          <button
            onClick={() => setMenu(true)}
            data-testid="button-open-menu"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_0_16px_hsl(var(--primary)/0.4)]"
            aria-label={t('القائمة', 'Menu')}
            aria-haspopup="dialog"
          >
            <Menu size={20} />
          </button>
        </div>
      </div>
      <NavDrawer open={menu} onClose={closeMenu} />
      <CartDrawer open={cartOpen} onClose={closeCart} />
    </header>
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
  const { isSignedIn } = useAuth();
  const [loc] = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc]);
  const social = [
    { href: SOCIAL.tiktok, icon: FaTiktok, label: 'TikTok', id: 'tiktok' },
    { href: SOCIAL.instagram, icon: FaInstagram, label: 'Instagram', id: 'instagram' },
    { href: SOCIAL.facebook, icon: FaFacebookF, label: 'Facebook', id: 'facebook' },
    { href: SOCIAL.whatsapp, icon: FaWhatsapp, label: 'WhatsApp', id: 'whatsapp' },
  ];
  const quick = [
    { href: '/track', label: t('تتبع الطلب', 'Track your order'), id: 'track' },
    { href: '/store', label: t('المنتجات والفئات', 'Products & categories'), id: 'store' },
    { href: '/cart', label: t('سلة التسوق', 'Shopping cart'), id: 'cart' },
    { href: isSignedIn ? '/account' : '/login', label: isSignedIn ? t('حسابي', 'My account') : t('تسجيل الدخول', 'Sign in'), id: 'account' },
  ];
  return (
    <div className="min-h-[100dvh]">
      <Header />
      <main>{children}</main>
      <footer className="mt-20 border-t border-border bg-ink text-ink-foreground">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-4">
          <div className="md:col-span-1">
            <div className="font-display text-2xl font-bold">VOLTURA <span className="text-primary">CENTER</span></div>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-foreground/60">
              {t('وجهتك في ليبيا لقطع الكمبيوتر وتجهيزات الألعاب. اختر ترقيتك التالية بثقة.', 'Libya\'s destination for computer parts and gaming setups. Pick your next upgrade with confidence.')}
            </p>
            <a href={`https://${SITE_DOMAIN}`} className="mt-3 inline-block font-mono text-sm text-primary" dir="ltr" data-testid="link-footer-domain">{SITE_DOMAIN}</a>
          </div>
          <div className="space-y-3 text-sm">
            <div className="font-mono text-xs tracking-widest text-primary">{t('تواصل', 'CONTACT')}</div>
            <a href={`tel:${PHONE_INTL}`} className="flex items-center gap-2 font-mono text-base" data-testid="link-contact-phone" dir="ltr">
              <Phone size={16} /> {PHONE_INTL}
            </a>
            <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2" data-testid="link-footer-whatsapp">
              <FaWhatsapp size={16} /> {t('واتساب', 'WhatsApp')} <span dir="ltr" className="font-mono text-ink-foreground/60">{PHONE_INTL}</span>
            </a>
          </div>
          <div className="space-y-3 text-sm">
            <div className="font-mono text-xs tracking-widest text-primary">{t('تابعنا', 'FOLLOW US')}</div>
            <div className="flex gap-2">
              {social.map((x) => (
                <a key={x.id} href={x.href} target="_blank" rel="noopener noreferrer" aria-label={`Voltura Center ${x.label}`} data-testid={`link-footer-${x.id}`}
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 transition hover:border-primary hover:text-primary"><x.icon size={16} /></a>
              ))}
            </div>
            <div className="text-ink-foreground/60">Voltura Center</div>
          </div>
          <div className="space-y-2 text-sm">
            <div className="font-mono text-xs tracking-widest text-primary">{t('روابط سريعة', 'QUICK LINKS')}</div>
            {quick.map((l) => <Link key={l.id} href={l.href} className="block text-ink-foreground/80 hover:text-primary" data-testid={`link-footer-${l.id}`}>{l.label}</Link>)}
            {isAdmin && (
              <Link href="/admin" className="inline-block pt-1 text-xs text-ink-foreground/60 underline-offset-4 hover:underline" data-testid="link-footer-admin">
                {t('مساحة الإدارة', 'Manager workspace')}
              </Link>
            )}
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-ink-foreground/50">© {new Date().getFullYear()} Voltura Center - {SITE_DOMAIN}</div>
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
