import { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { FaFacebookF, FaInstagram, FaTiktok, FaWhatsapp } from 'react-icons/fa';
import { Home, LogOut, PackageSearch, ShieldCheck, ShoppingCart, Store, UserRound } from 'lucide-react';
import { SideDrawer } from '@/components/side-drawer';
import { useLang, SOCIAL } from '@/lib/i18n';
import { useCart } from '@/lib/cart';
import { useAuth } from '@/lib/supabase-auth';
import { useIsAdmin } from '@/lib/admin-access';

export function NavDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useLang();
  const { count } = useCart();
  const { isSignedIn, signOut } = useAuth();
  const isAdmin = useIsAdmin();
  const [loc] = useLocation();
  useEffect(() => { if (open) onClose(); /* close after navigating */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loc]);

  const links = [
    { href: '/', icon: Home, label: t('الرئيسية', 'Home'), id: 'home' },
    { href: '/store', icon: Store, label: t('المنتجات والفئات', 'Products & Categories'), id: 'store' },
    { href: '/track', icon: PackageSearch, label: t('تتبع الطلب', 'Track Order'), id: 'track' },
    { href: isSignedIn ? '/account' : '/login', icon: UserRound, label: isSignedIn ? t('حسابي', 'My Account') : t('حسابي / تسجيل الدخول', 'My Account / Login'), id: 'account' },
    { href: '/cart', icon: ShoppingCart, label: t('سلة التسوق', 'Shopping Cart'), id: 'cart', badge: count },
  ];
  const socials = [
    { href: SOCIAL.tiktok, icon: FaTiktok, label: 'TikTok', id: 'tiktok' },
    { href: SOCIAL.instagram, icon: FaInstagram, label: 'Instagram', id: 'instagram' },
    { href: SOCIAL.facebook, icon: FaFacebookF, label: 'Facebook', id: 'facebook' },
    { href: SOCIAL.whatsapp, icon: FaWhatsapp, label: 'WhatsApp', id: 'whatsapp' },
  ];
  return (
    <SideDrawer open={open} onClose={onClose} title={t('القائمة', 'Menu')} testId="drawer-nav">
      <nav className="flex flex-col gap-1 p-3">
        {links.map((l) => {
          const active = l.href === '/' ? loc === '/' : loc === l.href || loc.startsWith(`${l.href}/`);
          return (
            <Link key={l.id} href={l.href} onClick={onClose} data-testid={`link-drawer-${l.id}`}
              className={`flex items-center gap-3 rounded-2xl px-4 py-3.5 text-[15px] font-semibold transition hover:bg-muted ${active ? 'bg-primary text-primary-foreground hover:bg-primary' : ''}`}>
              <l.icon size={20} />
              <span className="flex-1">{l.label}</span>
              {!!l.badge && l.badge > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 font-mono text-[11px] font-bold text-white">{l.badge}</span>}
            </Link>
          );
        })}
        {isAdmin && (
          <Link href="/admin" onClick={onClose} className="flex items-center gap-3 rounded-2xl px-4 py-3.5 text-[15px] font-semibold hover:bg-muted" data-testid="link-drawer-admin">
            <ShieldCheck size={20} /> {t('مساحة الإدارة', 'Admin dashboard')}
          </Link>
        )}
        {isSignedIn && (
          <button onClick={() => { onClose(); void signOut({ redirectUrl: '/' }); }} className="flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3.5 text-start text-[15px] font-semibold text-muted-foreground hover:bg-muted" data-testid="button-drawer-signout">
            <LogOut size={20} /> {t('تسجيل الخروج', 'Sign out')}
          </button>
        )}
      </nav>
      <div className="border-t border-border p-4">
        <div className="mb-3 font-mono text-[11px] font-bold tracking-[0.25em] text-primary">{t('تابعنا', 'FOLLOW VOLTURA CENTER')}</div>
        <div className="grid grid-cols-2 gap-2">
          {socials.map((s) => (
            <a key={s.id} href={s.href} target="_blank" rel="noopener noreferrer" data-testid={`link-drawer-${s.id}`}
              className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-3 text-sm font-semibold transition hover:border-primary hover:text-primary">
              <s.icon size={17} /> {s.label}
            </a>
          ))}
        </div>
      </div>
    </SideDrawer>
  );
}
