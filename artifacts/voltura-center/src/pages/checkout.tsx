import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { Check, Copy, Loader2, ShoppingCart, UserRound, X, Zap } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { Shell, PageTitle } from '@/components/shell';
import { CitySelect, cityLabel } from '@/components/city-select';
import { useLang, money, WA_NUMBER, SITE_URL, PAYMENT, type Lang } from '@/lib/i18n';
import { useCart, useCartRefresh, type CartLine } from '@/lib/cart';
import { useAuth } from '@/lib/supabase-auth';
import { getProfile, placeOrder, orderErrorCode, type PaymentMethod, type PlacedOrder } from '@/lib/orders-api';
import { displayPhone, toLocalPhone } from '@/lib/phone';
import { btnGhost, btnPrimary, inputCls, useSeo } from '@/lib/util';

type Form = { name: string; city: string; address: string; phone: string; payment: '' | PaymentMethod; note: string };

/** Pre-formatted WhatsApp message (in the selected language) with the order details and the tracking link. */
function whatsappUrl(lang: Lang, order: PlacedOrder, f: Form, lines: CartLine[]): string {
  const ar = lang === 'ar';
  const pay = PAYMENT[f.payment as string]![ar ? 0 : 1];
  const items = lines.map((l) => `- ${l.quantity} × ${ar ? l.nameArabic : l.nameEnglish} (${(l.price * l.quantity).toLocaleString('en-US')})`).join('\n');
  const text = ar
    ? `مرحباً فولتورا سنتر 👋\nطلب جديد رقم: #${order.orderNumber}\n\nالاسم: ${f.name}\nالهاتف: ${f.phone}\nالمدينة: ${cityLabel(f.city, 'ar')}\nالعنوان: ${f.address}\nطريقة الدفع: ${pay}\n\nالمنتجات:\n${items}\n\nالإجمالي: ${money(order.totalPrice, 'ar')}\n\nرابط تتبع الطلب: ${SITE_URL}/track?q=${order.orderNumber}`
    : `Hello Voltura Center 👋\nNew order: #${order.orderNumber}\n\nName: ${f.name}\nPhone: ${f.phone}\nCity: ${cityLabel(f.city, 'en')}\nAddress: ${f.address}\nPayment: ${pay}\n\nItems:\n${items}\n\nTotal: ${money(order.totalPrice, 'en')}\n\nTrack my order: ${SITE_URL}/track?q=${order.orderNumber}`;
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
}
type Errors = Partial<Record<keyof Form, string>>;

function Field({ label, error, optional, children }: { label: string; error?: string; optional?: boolean; children: ReactNode }) {
  const { t } = useLang();
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-bold text-muted-foreground">{label}{optional && <span className="font-normal"> ({t('اختياري', 'optional')})</span>}</span>
      {children}
      {error && <span className="block text-xs text-destructive" role="alert">{error}</span>}
    </label>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[2rem] border border-border bg-background p-5 sm:rounded-[2rem]" data-testid="modal-guest-checkout">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{title}</h2>
          <button onClick={onClose} aria-label="close" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-muted" data-testid="button-close-guest-modal"><X size={16} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  const { t, lang } = useLang();
  const { lines, total, clear } = useCart();
  const { isLoaded, isSignedIn } = useAuth();
  const cartQuery = useCartRefresh();
  const requestId = useRef(crypto.randomUUID());
  const [form, setForm] = useState<Form>({ name: '', city: '', address: '', phone: '', payment: '', note: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState<{ order: PlacedOrder; wa: string } | null>(null);
  const [guestOpen, setGuestOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  useSeo(t('إتمام الشراء', 'Checkout'), t('أكمل طلبك كعميل مسجّل أو كزائر بدون حساب.', 'Complete your order as a registered customer or as a guest.'));

  // Registered customers: contact details and saved city are filled in automatically (the address stays editable).
  const profile = useQuery({ queryKey: ['account-profile'], queryFn: getProfile, enabled: isLoaded && isSignedIn, retry: false });
  useEffect(() => {
    const p = profile.data;
    if (!p) return;
    setForm((s) => ({ ...s, name: s.name || p.fullName, phone: s.phone || (p.phone ? displayPhone(p.phone) : ''), city: s.city || p.city }));
  }, [profile.data]);

  const set = (key: keyof Form) => (e: { target: { value: string } }) => {
    setForm((s) => ({ ...s, [key]: e.target.value }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const unavailable = lines.some((l) => l.quantity > l.stock);

  const validate = (): Errors => {
    const e: Errors = {};
    if (form.name.trim().length < 2) e.name = t('أدخل اسمك الكامل.', 'Enter your full name.');
    if (!toLocalPhone(form.phone)) e.phone = t('أدخل رقم هاتف ليبي صحيحاً مثل 0912345678.', 'Enter a valid Libyan mobile number, e.g. 0912345678.');
    if (form.city.trim().length < 2) e.city = t('اختر مدينتك أو اكتبها.', 'Select or type your city.');
    if (form.address.trim().length < 3) e.address = t('أدخل عنوان التوصيل.', 'Enter your delivery address.');
    if (!form.payment) e.payment = t('اختر طريقة الدفع.', 'Choose a payment method.');
    if (form.note.length > 500) e.note = t('الملاحظات طويلة جداً (500 حرف كحد أقصى).', 'Notes are too long (500 characters maximum).');
    return e;
  };

  const serverMessage = (code: string) => ({
    insufficient_stock: t('بعض الكميات لم تعد متوفرة. راجع السلة ثم أعد المحاولة.', 'Some quantities are no longer available. Review your cart and try again.'),
    product_unavailable: t('أحد المنتجات لم يعد متوفراً. راجع السلة.', 'A product in your cart is no longer available. Review your cart.'),
    price_changed: t('تغيّرت الأسعار. راجع الإجمالي الجديد ثم أكّد الطلب.', 'Prices have changed. Review the new total and confirm again.'),
    request_reused: t('تعذر تأكيد الطلب. حدّث الصفحة وحاول مجدداً.', 'The order could not be confirmed. Reload the page and try again.'),
    rate_limited: t('محاولات كثيرة. حاول لاحقاً أو تواصل معنا عبر واتساب.', 'Too many attempts. Try again later or contact us on WhatsApp.'),
    invalid_phone: t('أدخل رقم هاتف ليبي صحيحاً.', 'Enter a valid Libyan mobile number.'),
    network: t('تعذر الاتصال بالخادم. تحقق من الإنترنت وحاول مجدداً.', 'Could not reach the server. Check your connection and try again.'),
  } as Record<string, string>)[code] ?? t('تعذر إرسال الطلب. سلتك محفوظة، حاول مرة أخرى.', 'Could not place the order. Your cart is saved, please try again.');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setServerError('');
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length || !form.payment) return;
    setBusy(true);
    const snapshot = lines;
    try {
      const order = await placeOrder({
        requestId: requestId.current,
        customerName: form.name.trim(),
        city: form.city.trim(),
        deliveryAddress: form.address.trim(),
        phone: toLocalPhone(form.phone)!,
        paymentMethod: form.payment,
        note: form.note.trim() || undefined,
        expectedTotalPrice: total,
        items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
      });
      try { localStorage.setItem('voltura-last-order', order.orderNumber); } catch { /* storage may be blocked */ }
      setGuestOpen(false);
      setPlaced({ order, wa: whatsappUrl(lang, order, { ...form, phone: toLocalPhone(form.phone)! }, snapshot) });
      clear();
    } catch (err) {
      const code = orderErrorCode(err);
      setServerError(serverMessage(code));
      if (code === 'price_changed' || code === 'insufficient_stock' || code === 'product_unavailable') void cartQuery.refetch();
    } finally {
      setBusy(false);
    }
  };

  // The order is saved: send the buyer straight to the store's WhatsApp chat with the pre-written message.
  useEffect(() => {
    if (!placed) return;
    const id = window.setTimeout(() => window.location.assign(placed.wa), 1200);
    return () => window.clearTimeout(id);
  }, [placed]);

  if (placed) {
    const { order } = placed;
    const copy = async () => {
      try { await navigator.clipboard.writeText(order.orderNumber); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard unavailable */ }
    };
    return (
      <Shell>
        <div className="mx-auto max-w-lg px-4 pt-10" data-testid="state-order-placed">
          <div className="space-y-5 rounded-3xl bg-ink p-7 text-center text-ink-foreground shadow-[0_0_40px_hsl(var(--primary)/0.15)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check size={28} /></div>
            <div>
              <h1 className="font-display text-2xl font-bold">{t('تم استلام طلبك بنجاح', 'Your order was received')}</h1>
              <p className="mt-1 text-sm text-ink-foreground/70">{t('جارٍ تحويلك إلى واتساب لإرسال تفاصيل الطلب إلى فريق المتجر...', 'Redirecting you to WhatsApp to send the order details to the store team...')}</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4">
              <div className="font-mono text-xs tracking-widest text-primary">{t('رقم الطلب', 'ORDER CODE')}</div>
              <div className="mt-1 font-mono text-3xl font-bold tracking-wider" dir="ltr" data-testid="text-tracking-id">#{order.orderNumber}</div>
              <button type="button" onClick={copy} className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? t('تم النسخ', 'Copied') : t('نسخ الرقم', 'Copy code')}</button>
            </div>
            <div className="flex justify-between text-sm"><span className="text-ink-foreground/70">{t('الإجمالي', 'Total')}</span><span className="font-bold">{money(order.totalPrice, lang)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-ink-foreground/70">{t('طريقة الدفع', 'Payment')}</span><span className="font-bold">{t(...PAYMENT[order.paymentMethod]!)}</span></div>
            <div className="flex flex-col gap-2">
              <a href={placed.wa} className={`${btnPrimary} bg-[#25D366] text-white shadow-none`} data-testid="link-open-whatsapp"><FaWhatsapp size={18} /> {t('افتح واتساب الآن', 'Open WhatsApp now')}</a>
              <Link href={`/track?q=${order.orderNumber}`} className={`${btnGhost} border-white/30 text-ink-foreground hover:bg-white/10`} data-testid="link-track-order">{t('تتبع الطلب', 'Track order')}</Link>
              <Link href="/store" className="pt-1 text-sm text-ink-foreground/70 underline">{t('متابعة التسوق', 'Continue shopping')}</Link>
            </div>
          </div>
        </div>
      </Shell>
    );
  }

  if (lines.length === 0) {
    return (
      <Shell>
        <PageTitle eyebrow={t('طلبك', 'YOUR ORDER')} title={t('إتمام الشراء', 'Checkout')} />
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-14 text-center" data-testid="state-empty-checkout">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted"><ShoppingCart size={28} /></div>
          <p className="font-display text-xl font-bold">{t('سلتك فارغة', 'Your cart is empty')}</p>
          <Link href="/store" className={btnPrimary}>{t('تصفح المتجر', 'Browse the store')}</Link>
        </div>
      </Shell>
    );
  }

  const payments: PaymentMethod[] = ['cash_on_delivery', 'bank_transfer'];
  const payHint: Record<PaymentMethod, string> = {
    cash_on_delivery: t('ادفع نقداً للمندوب عند استلام طلبك.', 'Pay the courier in cash when you receive your order.'),
    bank_transfer: t('سنتواصل معك عبر واتساب لتزويدك بتفاصيل التحويل.', 'We will contact you on WhatsApp with the transfer details.'),
  };

  const formFields = (
    <form onSubmit={submit} noValidate className="space-y-5" data-testid="form-checkout">
      <Field label={t('الاسم', 'Customer name')} error={errors.name}>
        <input className={inputCls} autoComplete="name" value={form.name} onChange={set('name')} data-testid="input-name" />
      </Field>
      <Field label={t('رقم الهاتف', 'Phone number')} error={errors.phone}>
        <input className={inputCls} type="tel" inputMode="numeric" dir="ltr" autoComplete="tel" placeholder="09XXXXXXXX" value={form.phone} onChange={(e) => set('phone')({ target: { value: e.target.value.replace(/[^\d+٠-٩\s]/g, '') } })} data-testid="input-phone" />
      </Field>
      <div className="space-y-1.5">
        <span className="text-xs font-bold text-muted-foreground">{t('المدينة', 'City')}</span>
        <CitySelect value={form.city} onChange={(c) => { setForm((s) => ({ ...s, city: c })); setErrors((s) => ({ ...s, city: undefined })); }} testId="city" />
        {errors.city && <span className="block text-xs text-destructive" role="alert">{errors.city}</span>}
      </div>
      <Field label={t('عنوان التوصيل', 'Delivery address')} error={errors.address}>
        <textarea className={`${inputCls} h-20 resize-none py-2.5`} maxLength={300} autoComplete="street-address" value={form.address} onChange={set('address')} placeholder={t('الحي، الشارع، أقرب نقطة دالة', 'Area, street, nearest landmark')} data-testid="input-address" />
      </Field>
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-xs font-bold text-muted-foreground">{t('طريقة الدفع', 'Payment method')}</legend>
        {payments.map((m) => (
          <label key={m} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${form.payment === m ? 'border-primary bg-muted' : 'border-border bg-card'}`}>
            <input type="radio" name="payment" value={m} checked={form.payment === m} onChange={() => { setForm((s) => ({ ...s, payment: m })); setErrors((s) => ({ ...s, payment: undefined })); }} className="mt-1 accent-[hsl(var(--primary))]" data-testid={`radio-payment-${m}`} />
            <span><span className="block text-sm font-bold">{t(...PAYMENT[m]!)}</span><span className="block text-xs text-muted-foreground">{payHint[m]}</span></span>
          </label>
        ))}
        {errors.payment && <span className="block text-xs text-destructive" role="alert">{errors.payment}</span>}
      </fieldset>
      <Field label={t('ملاحظات إضافية', 'Additional notes')} optional error={errors.note}>
        <textarea className={`${inputCls} h-20 resize-none py-2.5`} maxLength={500} value={form.note} onChange={set('note')} data-testid="input-note" />
      </Field>
      {unavailable && <p className="text-sm text-destructive" role="alert">{t('بعض الكميات غير متوفرة. عدّل السلة أولاً.', 'Some quantities are unavailable. Update your cart first.')}</p>}
      {serverError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert" data-testid="text-checkout-error">{serverError}</p>}
      <button className={`${btnPrimary} flex h-12 w-full`} disabled={busy || unavailable || cartQuery.isFetching} data-testid="button-confirm-purchase">
        {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        {busy ? t('جارٍ إرسال الطلب...', 'Placing your order...') : t('تأكيد الشراء وإرسال الطلب عبر واتساب', 'Confirm Purchase & send via WhatsApp')}
      </button>
    </form>
  );

  return (
    <Shell>
      <PageTitle eyebrow={t('طلبك', 'YOUR ORDER')} title={t('إتمام الشراء', 'Checkout')} />
      <div className="mx-auto grid max-w-5xl gap-6 px-4 md:grid-cols-[1.2fr_1fr]">
        {isSignedIn ? (
          <div className="space-y-4 rounded-3xl border border-card-border bg-card p-5 md:p-7" data-testid="panel-registered-checkout">
            <p className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2.5 text-sm"><UserRound size={16} className="text-primary" /> {t('تم تعبئة بياناتك من حسابك. يمكنك تعديل عنوان التوصيل.', 'Your details were filled in from your account. You can adjust the delivery address.')}</p>
            {formFields}
          </div>
        ) : (
          <div className="space-y-4 rounded-3xl border border-card-border bg-card p-5 md:p-7" data-testid="panel-guest-choice">
            <h2 className="font-display text-lg font-bold">{t('كيف تريد إكمال الطلب؟', 'How would you like to check out?')}</h2>
            <Link href="/login?next=/checkout" className={`${btnPrimary} flex w-full`} data-testid="link-checkout-login"><UserRound size={16} /> {t('تسجيل الدخول / إنشاء حساب', 'Sign in / Create account')}</Link>
            <p className="text-xs text-muted-foreground">{t('بالحساب تُعبّأ بياناتك تلقائياً وتتابع كل طلباتك بدون إدخال أي رمز.', 'With an account your details are filled in automatically and you follow all your orders without entering codes.')}</p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />{t('أو', 'or')}<span className="h-px flex-1 bg-border" /></div>
            <button onClick={() => setGuestOpen(true)} className={`${btnGhost} flex w-full`} data-testid="button-guest-checkout"><Zap size={16} /> {t('الشراء كزائر بدون حساب', 'Continue as guest')}</button>
          </div>
        )}
        <aside className="h-fit rounded-3xl bg-ink p-5 text-ink-foreground md:sticky md:top-32">
          <h2 className="font-display text-lg font-bold">{t('ملخص الطلب', 'Order summary')}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {lines.map((l) => (
              <li key={l.productId} className="flex justify-between gap-3"><span className="min-w-0">{l.quantity} × {lang === 'ar' ? l.nameArabic : l.nameEnglish}</span><span className="shrink-0 font-mono">{(l.price * l.quantity).toLocaleString('en-US')}</span></li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-4">
            <span className="text-ink-foreground/70">{t('الإجمالي', 'Total')}</span>
            <span className="font-display text-2xl font-bold text-primary" data-testid="text-checkout-total">{money(total, lang)}</span>
          </div>
          <Link href="/cart" className="mt-3 inline-block text-xs text-ink-foreground/70 underline">{t('تعديل السلة', 'Edit cart')}</Link>
        </aside>
      </div>
      {guestOpen && !isSignedIn && <Modal title={t('الشراء كزائر', 'Guest checkout')} onClose={() => setGuestOpen(false)}>{formFields}</Modal>}
    </Shell>
  );
}
