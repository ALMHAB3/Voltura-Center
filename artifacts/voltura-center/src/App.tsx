import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { SupabaseAuthProvider, useAuth } from '@/lib/supabase-auth';
import { LangProvider, useLang } from '@/lib/i18n';
import { CartProvider } from '@/lib/cart';
import { ThemeProvider } from '@/lib/theme';
const Home = lazy(() => import('@/pages/home'));
const StorePage = lazy(() => import('@/pages/store'));
const ProductPage = lazy(() => import('@/pages/product'));
const CartPage = lazy(() => import('@/pages/cart'));
const CheckoutPage = lazy(() => import('@/pages/checkout'));
const TrackPage = lazy(() => import('@/pages/track'));
const AdminAccessPage = lazy(() => import('@/pages/admin-access'));
const AdminLogin = lazy(() => import('@/pages/admin-login'));
const NotFound = lazy(() => import('@/pages/not-found'));
const AdminSummaryPage = lazy(() =>
  import('@/pages/admin').then((module) => ({ default: module.AdminSummaryPage })),
);
const AdminProductsPage = lazy(() =>
  import('@/pages/admin').then((module) => ({ default: module.AdminProductsPage })),
);
const AdminCategoriesPage = lazy(() =>
  import('@/pages/admin').then((module) => ({ default: module.AdminCategoriesPage })),
);
const AdminBrandsPage = lazy(() =>
  import('@/pages/admin').then((module) => ({ default: module.AdminBrandsPage })),
);
const AdminTagsPage = lazy(() =>
  import('@/pages/admin').then((module) => ({ default: module.AdminTagsPage })),
);
const AdminOrdersPage = lazy(() =>
  import('@/pages/admin').then((module) => ({ default: module.AdminOrdersPage })),
);
const AdminHeroPage = lazy(() =>
  import('@/pages/admin').then((module) => ({ default: module.AdminHeroPage })),
);
const AdminAnnouncementsPage = lazy(() =>
  import('@/pages/admin').then((module) => ({ default: module.AdminAnnouncementsPage })),
);

function RouteLoadingFallback() {
  const { t } = useLang();
  return (
    <div className="flex min-h-[40vh] items-center justify-center p-6" role="status" aria-live="polite">
      <span className="skel h-8 w-40 rounded-full" aria-hidden="true" />
      <span className="sr-only">{t('جارٍ تحميل الصفحة', 'Loading page')}</span>
    </div>
  );
}

function RouteChunkErrorFallback() {
  const { t } = useLang();
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 p-6 text-center" role="alert">
      <p>{t('تعذر تحميل الصفحة. تحقق من اتصالك وحاول مرة أخرى.', 'This page could not be loaded. Check your connection and try again.')}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-full bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground"
      >
        {t('إعادة المحاولة', 'Retry')}
      </button>
    </div>
  );
}

const queryClient = new QueryClient();

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function SupabaseQueryClientCacheInvalidator() {
  const { userId, isLoaded } = useAuth();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!isLoaded) return;
    if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) qc.clear();
    prevUserIdRef.current = userId;
  }, [isLoaded, userId, qc]);
  return null;
}

function RoutedErrorBoundary({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  return <ErrorBoundary resetKey={location} FallbackComponent={RouteChunkErrorFallback}>{children}</ErrorBoundary>;
}

function SupabaseProviderWithRoutes() {
  return (
    <SupabaseAuthProvider>
      <QueryClientProvider client={queryClient}>
        <SupabaseQueryClientCacheInvalidator />
        <TooltipProvider>
          <RoutedErrorBoundary>
            <Suspense fallback={<RouteLoadingFallback />}>
              <Switch>
                <Route path="/" component={Home} />
                <Route path="/store" component={StorePage} />
                <Route path="/product/:id" component={ProductPage} />
                <Route path="/cart" component={CartPage} />
                <Route path="/checkout" component={CheckoutPage} />
                <Route path="/track" component={TrackPage} />
                <Route path="/admin/login" component={AdminLogin} />
                <Route path="/admin" component={AdminSummaryPage} />
                <Route path="/admin/products" component={AdminProductsPage} />
                <Route path="/admin/categories" component={AdminCategoriesPage} />
                <Route path="/admin/brands" component={AdminBrandsPage} />
                <Route path="/admin/tags" component={AdminTagsPage} />
                <Route path="/admin/access" component={AdminAccessPage} />
                <Route path="/admin/orders" component={AdminOrdersPage} />
                <Route path="/admin/announcements" component={AdminAnnouncementsPage} />
                <Route path="/admin/hero" component={AdminHeroPage} />
                <Route component={NotFound} />
              </Switch>
            </Suspense>
          </RoutedErrorBoundary>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </SupabaseAuthProvider>
  );
}

function App() {
  return (
    <ThemeProvider>
    <LangProvider>
      <CartProvider>
        <WouterRouter base={basePath}>
          <SupabaseProviderWithRoutes />
        </WouterRouter>
      </CartProvider>
    </LangProvider>
    </ThemeProvider>
  );
}

export default App;
