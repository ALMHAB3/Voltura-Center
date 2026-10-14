import { useEffect, useRef, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { SupabaseAuthProvider, useAuth } from '@/lib/supabase-auth';
import { LangProvider } from '@/lib/i18n';
import { CartProvider } from '@/lib/cart';
import Home from '@/pages/home';
import StorePage from '@/pages/store';
import ProductPage from '@/pages/product';
import CartPage from '@/pages/cart';
import CheckoutPage from '@/pages/checkout';
import TrackPage from '@/pages/track';
import AccountPage from '@/pages/account';
import { LoginPage, RegisterPage } from '@/pages/account-auth';
import AdminAccessPage from '@/pages/admin-access';
import AdminLogin from '@/pages/admin-login';
import {
  AdminSummaryPage,
  AdminProductsPage,
  AdminCategoriesPage,
  AdminBrandsPage,
  AdminTagsPage,
  AdminOrdersPage,
} from '@/pages/admin';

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
  return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>;
}

function SupabaseProviderWithRoutes() {
  return (
    <SupabaseAuthProvider>
      <QueryClientProvider client={queryClient}>
        <SupabaseQueryClientCacheInvalidator />
        <TooltipProvider>
          <RoutedErrorBoundary>
            <Switch>
              <Route path="/" component={Home} />
              <Route path="/store" component={StorePage} />
              <Route path="/product/:id" component={ProductPage} />
              <Route path="/cart" component={CartPage} />
              <Route path="/checkout" component={CheckoutPage} />
              <Route path="/track" component={TrackPage} />
              <Route path="/login" component={LoginPage} />
              <Route path="/register" component={RegisterPage} />
              <Route path="/account" component={AccountPage} />
              <Route path="/admin/login" component={AdminLogin} />
              <Route path="/admin" component={AdminSummaryPage} />
              <Route path="/admin/products" component={AdminProductsPage} />
              <Route path="/admin/categories" component={AdminCategoriesPage} />
              <Route path="/admin/brands" component={AdminBrandsPage} />
              <Route path="/admin/tags" component={AdminTagsPage} />
              <Route path="/admin/access" component={AdminAccessPage} />
              <Route path="/admin/orders" component={AdminOrdersPage} />
              <Route component={NotFound} />
            </Switch>
          </RoutedErrorBoundary>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </SupabaseAuthProvider>
  );
}

function App() {
  return (
    <LangProvider>
      <CartProvider>
        <WouterRouter base={basePath}>
          <SupabaseProviderWithRoutes />
        </WouterRouter>
      </CartProvider>
    </LangProvider>
  );
}

export default App;
