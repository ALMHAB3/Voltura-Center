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
import { Eye, EyeOff, Loader2, Lock, Mail, ShieldCheck } from 'lucide-react';

const queryClient = new QueryClient();

const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');

function AuthWrap({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center overflow-hidden bg-foreground px-4 py-10">
      <div aria-hidden className="pointer-events-none absolute -top-40 start-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute -bottom-40 end-0 h-80 w-80 rounded-full bg-primary/10 blur-3xl" />
      <div className="relative z-10 flex w-full flex-col items-center">{children}</div>
    </div>
  );
}

type Translate = (ar: string, en: string) => string;

/** Turns a Supabase/network error into a clear, specific message for the customer. */
function authErrorMessage(err: unknown, t: Translate): string {
  const e = (err ?? {}) as { code?: string; status?: number; message?: string };
  const code = e.code ?? '';
  const msg = (e.message ?? '').toLowerCase();
  if (msg.includes('must be configured') || msg.includes('invalid api key') || code === 'bad_jwt') {
    return t('إعدادات الاتصال بالخادم غير صحيحة. يرجى التواصل مع إدارة الموقع.', 'The server connection is not configured correctly. Please contact the site administrator.');
  }
  if (msg.includes('failed to fetch') || msg.includes('networkerror') || msg.includes('load failed')) {
    return t('تعذر الاتصال بالخادم. تحقق من الإنترنت ثم حاول مجدداً.', 'Could not reach the server. Check your connection and try again.');
  }
  if (code === 'invalid_credentials' || msg.includes('invalid login')) {
    return t('البريد الإلكتروني أو كلمة المرور غير صحيحة.', 'Incorrect email or password.');
  }
  if (code === 'email_not_confirmed' || msg.includes('not confirmed')) {
    return t('يرجى تأكيد بريدك الإلكتروني أولاً من الرسالة التي وصلتك.', 'Please confirm your email first using the message we sent you.');
  }
  if (code === 'user_already_exists' || msg.includes('already registered')) {
    return t('هذا البريد مسجل مسبقاً. جرّب تسجيل الدخول.', 'This email is already registered. Try signing in.');
  }
  if (code === 'weak_password' || msg.includes('password should')) {
    return t('كلمة المرور ضعيفة. استخدم 8 أحرف على الأقل مع أرقام وحروف.', 'Password is too weak. Use at least 8 characters with letters and numbers.');
  }
  if (code === 'email_address_invalid' || code === 'validation_failed') {
    return t('عنوان البريد الإلكتروني غير صالح.', 'The email address is not valid.');
  }
  if (code === 'signup_disabled') {
    return t('إنشاء الحسابات متوقف حالياً.', 'Sign-ups are currently disabled.');
  }
  if (code.includes('rate_limit') || e.status === 429) {
    return t('محاولات كثيرة. انتظر قليلاً ثم حاول مجدداً.', 'Too many attempts. Please wait a little and try again.');
  }
  if (msg.includes('sending') && msg.includes('email')) {
    return t('تم إنشاء الحساب لكن تعذر إرسال رسالة التأكيد. حاول لاحقاً أو تواصل معنا.', 'Could not send the confirmation email. Please try again later or contact us.');
  }
  return t('تعذر إكمال العملية. تحقق من البريد وكلمة المرور ثم حاول مجدداً.', 'Could not complete this request. Check your email and password, then try again.');
}

function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' | 'recover' }) {
  const { t } = useLang();
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const next = readNext();
  const isSignUp = mode === 'sign-up';
  const isRecover = mode === 'recover';
  const destination = nextPath(next) ?? '/account';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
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
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  const title = isSignUp ? t('إنشاء حساب', 'Create account') : isRecover ? t('استعادة كلمة المرور', 'Reset password') : t('تسجيل الدخول', 'Sign in');
  const subtitle = isSignUp ? t('انضم إلى فولتورا سنتر', 'Join Voltura Center') : isRecover ? t('أدخل بريدك لإرسال رابط الاستعادة.', 'Enter your email to receive a reset link.') : t('أهلاً بعودتك إلى فولتورا سنتر', 'Welcome back to Voltura Center');
  const fieldIcon = 'pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground';

  return (
    <AuthWrap>
      <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-3xl border border-white/10 bg-card p-7 text-foreground shadow-2xl sm:p-9" data-testid={`form-${mode}`}>
        <div className="space-y-3 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-6 w-6" aria-hidden />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold">{title}</h1>
            <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-bold text-muted-foreground">{t('البريد الإلكتروني', 'Email')}</span>
          <div className="relative">
            <Mail className={fieldIcon} aria-hidden />
            <input className={`${inputCls} ps-10`} type="email" inputMode="email" autoComplete="email" dir="ltr" placeholder="name@example.com" required value={email} onChange={(event) => setEmail(event.target.value)} data-testid="input-auth-email" />
          </div>
        </label>
        {!isRecover && <label className="block space-y-1.5">
          <span className="text-xs font-bold text-muted-foreground">{t('كلمة المرور', 'Password')}</span>
          <div className="relative">
            <Lock className={fieldIcon} aria-hidden />
            <input className={`${inputCls} ps-10 pe-11`} type={showPassword ? 'text' : 'password'} dir="ltr" autoComplete={isSignUp ? 'new-password' : 'current-password'} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} data-testid="input-auth-password" />
            <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label={showPassword ? t('إخفاء كلمة المرور', 'Hide password') : t('إظهار كلمة المرور', 'Show password')}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {isSignUp && <span className="block text-xs text-muted-foreground">{t('8 أحرف على الأقل.', 'At least 8 characters.')}</span>}
        </label>}
        {mode === 'sign-in' && <div className="-mt-2 text-end"><a className="text-xs font-bold text-foreground underline" href={`${basePath}/forgot-password`}>{t('نسيت كلمة المرور؟', 'Forgot password?')}</a></div>}
        {error && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert">{error}</p>}
        {notice && <p className="rounded-xl border border-primary/40 bg-primary/10 px-3 py-2.5 text-sm" role="status">{notice}</p>}
        <button className={`${btnPrimary} flex w-full items-center justify-center gap-2`} disabled={busy} data-testid="button-auth-submit">
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {busy ? t('جارٍ الإرسال...', 'Submitting...') : isSignUp ? t('إنشاء الحساب', 'Create account') : isRecover ? t('إرسال رابط الاستعادة', 'Send reset link') : t('دخول', 'Sign in')}
        </button>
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
