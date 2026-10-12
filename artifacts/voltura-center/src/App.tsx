import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import { readNext, nextPath, nextQuery } from '@/lib/auth-next';
import { getSupabaseBrowserClient, SupabaseAuthProvider, useAuth } from '@/lib/supabase-auth';
import { LangProvider, useLang } from '@/lib/i18n';
import { CartProvider } from '@/lib/cart';
import Home from '@/pages/home';
import StorePage from '@/pages/store';
import ProductPage from '@/pages/product';
import CartPage from '@/pages/cart';
import CheckoutPage from '@/pages/checkout';
import TrackPage from '@/pages/track';
import RewardsPage from '@/pages/rewards';
import AccountPage from '@/pages/account';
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
import { btnPrimary, inputCls } from '@/lib/util';

const queryClient = new QueryClient();

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function AuthWrap({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center bg-foreground px-4 py-10">
      {children}
    </div>
  );
}

function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' | 'recover' }) {
  const { t } = useLang();
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const next = readNext();
  const isSignUp = mode === 'sign-up';
  const isRecover = mode === 'recover';
  const destination = nextPath(next) ?? '/account';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const auth = getSupabaseBrowserClient().auth;
      if (isRecover) {
        const { error } = await auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}${basePath}/reset-password`,
        });
        if (error) throw error;
        setNotice(t('إذا كان البريد مسجلاً، ستصلك رسالة لإعادة تعيين كلمة المرور.', 'If this email is registered, you will receive a password reset link.'));
      } else {
        const result = isSignUp
          ? await auth.signUp({
            email: email.trim(),
            password,
            options: { emailRedirectTo: `${window.location.origin}${basePath}/account` },
          })
          : await auth.signInWithPassword({ email: email.trim(), password });
        if (result.error) throw result.error;
        if (isSignUp && !result.data.session) {
          setNotice(t('تحقق من بريدك الإلكتروني لتأكيد حسابك، ثم سجّل الدخول.', 'Check your email to confirm your account, then sign in.'));
        } else {
          setLocation(destination);
        }
      }
    } catch {
      setError(t('تعذر إكمال العملية. تحقق من البريد وكلمة المرور ثم حاول مجدداً.', 'Could not complete this request. Check your email and password, then try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthWrap>
      <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-2xl bg-card p-6 text-foreground" data-testid={`form-${mode}`}>
        <div>
          <h1 className="font-display text-2xl font-bold">{isSignUp ? t('إنشاء حساب', 'Create account') : isRecover ? t('استعادة كلمة المرور', 'Reset password') : t('تسجيل الدخول', 'Sign in')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{isSignUp ? t('انضم إلى فولتورا سنتر', 'Join Voltura Center') : isRecover ? t('أدخل بريدك لإرسال رابط الاستعادة.', 'Enter your email to receive a reset link.') : t('أهلاً بعودتك إلى فولتورا سنتر', 'Welcome back to Voltura Center')}</p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-muted-foreground">{t('البريد الإلكتروني', 'Email')}</span>
          <input className={inputCls} type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} data-testid="input-auth-email" />
        </label>
        {!isRecover && <label className="block space-y-1.5">
          <span className="text-xs font-bold text-muted-foreground">{t('كلمة المرور', 'Password')}</span>
          <input className={inputCls} type="password" autoComplete={isSignUp ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} data-testid="input-auth-password" />
        </label>}
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        {notice && <p className="text-sm" role="status">{notice}</p>}
        <button className={`${btnPrimary} w-full`} disabled={busy} data-testid="button-auth-submit">
          {busy ? t('جارٍ الإرسال...', 'Submitting...') : isSignUp ? t('إنشاء الحساب', 'Create account') : isRecover ? t('إرسال رابط الاستعادة', 'Send reset link') : t('دخول', 'Sign in')}
        </button>
        {mode === 'sign-in' && <a className="block text-center text-sm font-bold text-foreground underline" href={`${basePath}/forgot-password`}>{t('نسيت كلمة المرور؟', 'Forgot password?')}</a>}
        <p className="text-center text-sm text-muted-foreground">
          {isSignUp ? t('لديك حساب؟', 'Already registered?') : isRecover ? t('تذكرت كلمة المرور؟', 'Remember your password?') : t('ليس لديك حساب؟', 'Need an account?')}{' '}
          <a className="font-bold text-foreground underline" href={`${basePath}${isSignUp || isRecover ? '/sign-in' : '/sign-up'}${nextQuery(next)}`}>
            {isSignUp || isRecover ? t('تسجيل الدخول', 'Sign in') : t('إنشاء حساب', 'Create account')}
          </a>
        </p>
      </form>
    </AuthWrap>
  );
}

function ResetPasswordPage() {
  const { t } = useLang();
  const [, setLocation] = useLocation();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (password.length < 8) return setError(t('يجب أن تتكون كلمة المرور من 8 أحرف على الأقل.', 'Password must be at least 8 characters.'));
    if (password !== confirmation) return setError(t('كلمتا المرور غير متطابقتين.', 'Passwords do not match.'));
    setBusy(true);
    try {
      const { error: updateError } = await getSupabaseBrowserClient().auth.updateUser({ password });
      if (updateError) throw updateError;
      setDone(true);
    } catch {
      setError(t('انتهت صلاحية الرابط أو تعذر تحديث كلمة المرور. اطلب رابطاً جديداً.', 'This link expired or the password could not be updated. Request a new link.'));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return <AuthWrap><div className="w-full max-w-md space-y-4 rounded-2xl bg-card p-6 text-center text-foreground">
      <h1 className="font-display text-2xl font-bold">{t('تم تحديث كلمة المرور', 'Password updated')}</h1>
      <button className={btnPrimary} onClick={() => setLocation(`${basePath}/sign-in`)}>{t('تسجيل الدخول', 'Sign in')}</button>
    </div></AuthWrap>;
  }

  return <AuthWrap><form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-2xl bg-card p-6 text-foreground" data-testid="form-reset-password">
    <div>
      <h1 className="font-display text-2xl font-bold">{t('تعيين كلمة مرور جديدة', 'Set a new password')}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{t('أدخل كلمة المرور الجديدة لحسابك.', 'Enter a new password for your account.')}</p>
    </div>
    <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('كلمة المرور الجديدة', 'New password')}</span>
      <input className={inputCls} type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></label>
    <label className="block space-y-1.5"><span className="text-xs font-bold text-muted-foreground">{t('تأكيد كلمة المرور', 'Confirm password')}</span>
      <input className={inputCls} type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
    {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
    <button className={`${btnPrimary} w-full`} disabled={busy}>{busy ? t('جارٍ الحفظ...', 'Saving...') : t('تحديث كلمة المرور', 'Update password')}</button>
  </form></AuthWrap>;
}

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
  const [, setLocation] = useLocation();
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
              <Route path="/rewards" component={RewardsPage} />
              <Route path="/account" component={AccountPage} />
              <Route path="/admin/login" component={AdminLogin} />
              <Route path="/sign-in/*?" component={() => <AuthForm mode="sign-in" />} />
              <Route path="/sign-up/*?" component={() => <AuthForm mode="sign-up" />} />
              <Route path="/forgot-password" component={() => <AuthForm mode="recover" />} />
              <Route path="/reset-password" component={ResetPasswordPage} />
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
