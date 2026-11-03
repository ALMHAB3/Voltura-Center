import { useEffect, type ReactNode } from 'react';
import { Link, Redirect, useLocation } from 'wouter';
import { useAuth } from '@/lib/supabase-auth';
import { useGetAdminSummary, getGetAdminSummaryQueryKey } from '@workspace/api-client-react';
import { useAdminIdentity } from '@/lib/admin-access';
import { LayoutDashboard, Package, Layers, Tags, Tag, ClipboardList, LogOut, RefreshCw, ShieldCheck, Radio } from 'lucide-react';
import { Brand } from '@/components/shell';
import { useLang } from '@/lib/i18n';
import { btnGhost, btnPrimary, useSeo } from '@/lib/util';

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

export const TABS = [
  { href: '/admin', icon: LayoutDashboard, ar: 'الملخص', en: 'Summary', id: 'summary' },
  { href: '/admin/orders', icon: ClipboardList, ar: 'الطلبات', en: 'Orders', id: 'orders' },
  { href: '/admin/products', icon: Package, ar: 'المنتجات', en: 'Products', id: 'products' },
  { href: '/admin/categories', icon: Layers, ar: 'الفئات', en: 'Categories', id: 'categories' },
  { href: '/admin/brands', icon: Tag, ar: 'العلامات', en: 'Brands', id: 'brands' },
  { href: '/admin/tags', icon: Tags, ar: 'الوسوم', en: 'Tags', id: 'tags' },
  { href: '/admin/announcements', icon: Radio, ar: 'شريط الإعلانات', en: 'Ticker', id: 'announcements' },
  { href: '/admin/access', icon: ShieldCheck, ar: 'صلاحيات الإدارة', en: 'Access', id: 'access', ownerOnly: true },
];

function Skeleton() {
  return <div className="flex min-h-[100dvh] items-center justify-center "><div className="skel h-16 w-64" /></div>;
}

function NeutralError({ retry, status }: { retry: () => void; status: number | null }) {
  const { t } = useLang();
  // Shown only to a signed-in staff member, so it can name the exact setting to fix.
  const hint = status === 401
    ? t('تعذر على الخادم التحقق من جلستك. راجع SUPABASE_URL و SUPABASE_SECRET_KEY في Vercel ثم اضغط Redeploy.', 'The server could not verify your session. Check SUPABASE_URL and SUPABASE_SECRET_KEY in Vercel, then Redeploy.')
    : status === 503
      ? t('المتغير ADMIN_EMAILS غير مضبوط في Vercel. أضف بريد المدير ثم اضغط Redeploy.', 'ADMIN_EMAILS is not set in Vercel. Add the admin email, then Redeploy.')
      : status === 404
        ? t('الخادم (API) غير منشور. افتح /api/healthz وراجع Build Logs في Vercel.', 'The API is not deployed. Open /api/healthz and check the Build Logs in Vercel.')
        : status === null
          ? t('تعذر الاتصال بالخادم. تحقق من الإنترنت ثم أعد المحاولة.', 'Could not reach the server. Check your connection and retry.')
          : t('خطأ في الخادم. افتح Vercel > Logs لمعرفة السبب.', 'Server error. Open Vercel > Logs to see the cause.');
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 p-4 text-center" data-testid="state-neutral-error">
      <p className="font-display text-xl font-bold">{t('حدث خطأ ما', 'Something went wrong')}</p>
      <p className="max-w-md text-sm text-muted-foreground" data-testid="text-error-hint">{hint}</p>
      <p className="font-mono text-xs text-muted-foreground" dir="ltr">HTTP {status ?? 'network'}</p>
      <div className="flex gap-2">
        <button onClick={retry} className={btnPrimary} data-testid="button-recheck"><RefreshCw size={16} /> {t('إعادة المحاولة', 'Retry')}</button>
        <Link href="/" className={btnGhost} data-testid="link-neutral-home">{t('المتجر', 'Storefront')}</Link>
      </div>
    </div>
  );
}

function AuthorizedSeo({ title }: { title: string }) {
  useSeo(title, 'Voltura Center admin');
  useEffect(() => {
    const prevTitle = document.title;
    const sel = ['meta[name="description"]', 'meta[property="og:title"]', 'meta[property="og:description"]'];
    return () => {
      // Admin SEO must not outlive authorization (route or user switch).
      document.title = 'Voltura Center';
      sel.forEach((q) => document.head.querySelector(q)?.setAttribute('content', q.includes('title') ? 'Voltura Center' : ''));
      void prevTitle;
    };
  }, []);
  return null;
}

function Inner({ title, ownerOnly, children }: { title: string; ownerOnly?: boolean; children: ReactNode }) {
  const { t } = useLang();
  const [loc] = useLocation();
  const { signOut, user } = useAuth();
  const me = useAdminIdentity();
  const summary = useGetAdminSummary({ query: { queryKey: getGetAdminSummaryQueryKey(), enabled: !!me.identity, refetchInterval: 15000 } });
  const pending = summary.data?.pendingOrderCount ?? 0;
  if (me.isLoading) return <Skeleton />;
  if (me.isError && (me.status === 403)) return <Redirect to="/" />;
  if (!me.identity) return <NeutralError retry={() => me.refetch()} status={me.status} />;
  if (ownerOnly && me.identity.role !== 'owner') return <Redirect to="/admin" />;
  const isOwner = me.identity.role === 'owner';
  const out = () => signOut({ redirectUrl: basePath || '/' });
  return (
    <div className="min-h-[100dvh] md:grid md:grid-cols-[15rem_1fr]">
      <AuthorizedSeo title={title} />
      <aside className="bg-foreground text-background md:sticky md:top-0 md:h-[100dvh]">
        <div className="flex items-center justify-between p-4 md:flex-col md:items-start md:gap-3 md:p-5">
          <div className="text-background [&_span]:text-background [&_span>span]:text-background/50"><Brand size={32} /></div>
          <div className="font-mono text-[10px] tracking-[0.3em] text-primary">{t('مساحة المدير', 'MANAGER WORKSPACE')}</div>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 md:flex-col md:px-3">
          {TABS.filter((tb) => !tb.ownerOnly || isOwner).map((tb) => {
            const on = loc === tb.href;
            return (
              <Link key={tb.id} href={tb.href} data-testid={`link-admin-${tb.id}`} className={`flex shrink-0 items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold transition md:rounded-xl ${on ? 'bg-primary text-primary-foreground' : 'text-background/70 hover:bg-white/10'}`}>
                <tb.icon size={16} /> {t(tb.ar, tb.en)}
                {tb.id === 'orders' && pending > 0 && <span className="rounded-full bg-accent px-1.5 text-[10px] font-bold text-white" data-testid="badge-pending-orders">{pending}</span>}
              </Link>
            );
          })}
        </nav>
        <div className="hidden space-y-1 p-3 md:absolute md:inset-x-0 md:bottom-0 md:block">
          <div className="truncate px-4 pb-1 font-mono text-[11px] text-background/50" dir="ltr" data-testid="text-admin-email">{user?.email}</div>
          <button onClick={out} className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-4 py-2.5 text-sm text-background/70 hover:bg-white/10" data-testid="button-admin-signout"><LogOut size={16} /> {t('خروج', 'Sign out')}</button>
        </div>
      </aside>
      <main className="min-w-0 p-4 md:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="font-display text-3xl font-bold">{title}</h1>
          <button onClick={out} className="cursor-pointer text-sm underline md:hidden" data-testid="button-admin-signout-mobile">{t('خروج', 'Sign out')}</button>
        </div>
        {children}
      </main>
    </div>
  );
}

export function Gate({ title, ownerOnly, children }: { title: string; ownerOnly?: boolean; children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <Skeleton />;
  if (!isSignedIn) return <Redirect to="/admin/login" />;
  return <Inner title={title} ownerOnly={ownerOnly}>{children}</Inner>;
}
