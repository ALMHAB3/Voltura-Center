import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'wouter';
import { Check, Copy, Loader2, ShoppingCart } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa';
import { Shell, PageTitle } from '@/components/shell';
import { useLang, money, WA_LINK, PAYMENT } from '@/lib/i18n';
import { useCart, useCartRefresh } from '@/lib/cart';
import { placeOrder, orderErrorCode, type PaymentMethod, type PlacedOrder } from '@/lib/orders-api';
import { toLocalPhone } from '@/lib/phone';
import { btnGhost, btnPrimary, inputCls, useSeo } from '@/lib/util';

type Form = { name: string; region: string; deliveryAddress: string; phone: string; payment: '' | PaymentMethod; note: string };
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

export default function CheckoutPage() {
  const { t, lang } = useLang();
  const { lines, total, clear } = useCart();
  const cartQuery = useCartRefresh();
  const requestId = useRef(crypto.randomUUID());
  const [form, setForm] = useState<Form>({ name: '', region: '', deliveryAddress: '', phone: '', payment: '', note: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState('');
  const [busy, setBusy] = useState(false);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [copied, setCopied] = useState(false);
  useSeo(t('إتمام الشراء', 'Checkout'), t('أكمل طلبك بدون إنشاء حساب.', 'Complete your order without creating an account.'));

  const set = (key: keyof Form) => (e: { target: { value: string } }) => {
    setForm((s) => ({ ...s, [key]: e.target.value }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const unavailable = lines.some((l) => l.quantity > l.stock);

  const validate = (): Errors => {
    const e: Errors = {};
    if (form.name.trim().length < 2) e.name = t('أدخل اسمك الكامل.', 'Enter your full name.');
    if (form.region.trim().length < 2) e.region = t('أدخل المنطقة أو المدينة.', 'Enter your region or city.');
    if (form.deliveryAddress.trim().length < 5) e.deliveryAddress = t('أدخل الشارع أو أقرب نقطة دالة.', 'Enter a street or nearby landmark.');
    if (!toLocalPhone(form.phone)) e.phone = t('أدخل رقم هاتف ليبي صحيحاً مثل 0912345678.', 'Enter a valid Libyan mobile number, e.g. 0912345678.');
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
    try {
      const order = await placeOrder({
        requestId: requestId.current,
        customerName: form.name.trim(),
        region: form.region.trim(),
        deliveryAddress: form.deliveryAddress.trim(),
        phone: toLocalPhone(form.phone)!,
        paymentMethod: form.payment,
        note: form.note.trim() || undefined,
        expectedTotalPrice: total,
        items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
      });
      try { localStorage.setItem('voltura-last-order', order.orderNumber); } catch { /* storage may be blocked */ }
      setPlaced(order);
      clear();
      if (order.whatsappUrl) window.location.assign(order.whatsappUrl);
    } catch (err) {
      const code = orderErrorCode(err);
      setServerError(serverMessage(code));
      if (code === 'price_changed' || code === 'insufficient_stock' || code === 'product_unavailable') void cartQuery.refetch();
    } finally {
      setBusy(false);
    }
  };

  if (placed) {
    const copy = async () => {
      try { await navigator.clipboard.writeText(placed.orderNumber); setCopied(true); window.setTimeout(() => setCopied(false), 2000); } catch { /* clipboard unavailable */ }
    };
    return (
      <Shell>
        <div className="mx-auto max-w-lg px-4 pt-10" data-testid="state-order-placed">
          <div className="space-y-5 rounded-3xl bg-foreground p-7 text-center text-background">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary text-primary-foreground"><Check size={28} /></div>
            <div>
              <h1 className="font-display text-2xl font-bold">{t('تم استلام طلبك بنجاح', 'Your order was received')}</h1>
              <p className="mt-1 text-sm text-background/70">{t('أُرسل طلبك إلى فريق المتجر وسيتواصلون معك للتأكيد.', 'Your order was sent to the store team, who will contact you to confirm.')}</p>
            </div>
            <div className="rounded-2xl bg-background/10 p-4">
              <div className="font-mono text-xs tracking-widest text-primary">{t('رقم تتبع الطلب', 'ORDER TRACKING ID')}</div>
              <div className="mt-1 font-mono text-3xl font-bold tracking-wider" dir="ltr" data-testid="text-tracking-id">{placed.orderNumber}</div>
              <button type="button" onClick={copy} className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-primary">{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? t('تم النسخ', 'Copied') : t('نسخ الرقم', 'Copy ID')}</button>
            </div>
            <div className="flex justify-between text-sm"><span className="text-background/70">{t('الإجمالي', 'Total')}</span><span className="font-bold">{money(placed.totalPrice, lang)}</span></div>
            <div className="flex justify-between text-sm"><span className="text-background/70">{t('طريقة الدفع', 'Payment')}</span><span className="font-bold">{t(...PAYMENT[placed.paymentMethod]!)}</span></div>
            {placed.paymentMethod === 'bank_transfer' && <p className="rounded-xl bg-background/10 p-3 text-xs text-background/80">{t('سنتواصل معك عبر واتساب على رقم هاتفك لتزويدك بتفاصيل التحويل قبل تجهيز الطلب.', 'We will contact you on WhatsApp, on the phone number you entered, with the transfer details before preparing your order.')}</p>}
            <p className="text-xs text-background/60">{t('احتفظ بهذا الرقم لمتابعة حالة طلبك.', 'Keep this ID to follow your order status.')}</p>
            <div className="flex flex-col gap-2">
              <Link href={`/track?q=${placed.orderNumber}`} className={btnPrimary} data-testid="link-track-order">{t('تتبع الطلب', 'Track order')}</Link>
              <a href={WA_LINK} target="_blank" rel="noopener noreferrer" className={`${btnGhost} border-background/30 bg-transparent text-background hover:bg-background/10`}><FaWhatsapp size={17} /> {t('تواصل عبر واتساب', 'Message us on WhatsApp')}</a>
              <Link href="/store" className="pt-1 text-sm text-background/70 underline">{t('متابعة التسوق', 'Continue shopping')}</Link>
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
  return (
    <Shell>
      <PageTitle eyebrow={t('طلبك', 'YOUR ORDER')} title={t('إتمام الشراء', 'Checkout')} />
      <div className="mx-auto grid max-w-5xl gap-6 px-4 md:grid-cols-[1.2fr_1fr]">
        <form onSubmit={submit} noValidate className="space-y-5 rounded-3xl border border-card-border bg-card p-5 md:p-7" data-testid="form-checkout">
          <Field label={t('الاسم', 'Customer name')} error={errors.name}>
            <input className={inputCls} autoComplete="name" value={form.name} onChange={set('name')} data-testid="input-name" />
          </Field>
          <Field label={t('المنطقة / المدينة', 'Region / City')} error={errors.region}>
            <input className={inputCls} autoComplete="address-level2" value={form.region} onChange={set('region')} data-testid="input-region" />
          </Field>
          <Field label={t('عنوان التوصيل بالتفصيل', 'Delivery address details')} error={errors.deliveryAddress}>
            <input className={inputCls} autoComplete="street-address" placeholder={t('الشارع، المبنى، أو أقرب نقطة دالة', 'Street, building, or nearby landmark')} value={form.deliveryAddress} onChange={set('deliveryAddress')} data-testid="input-delivery-address" />
          </Field>
          <Field label={t('رقم الهاتف', 'Phone number')} error={errors.phone}>
            <input className={inputCls} type="tel" inputMode="numeric" dir="ltr" autoComplete="tel" placeholder="09XXXXXXXX" value={form.phone} onChange={(e) => set('phone')({ target: { value: e.target.value.replace(/[^\d+٠-٩\s]/g, '') } })} data-testid="input-phone" />
          </Field>
          <fieldset className="space-y-2">
            <legend className="mb-1.5 text-xs font-bold text-muted-foreground">{t('طريقة الدفع', 'Payment method')}</legend>
            {payments.map((m) => (
              <label key={m} className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${form.payment === m ? 'border-foreground bg-muted' : 'border-border bg-card'}`}>
                <input type="radio" name="payment" value={m} checked={form.payment === m} onChange={() => { setForm((s) => ({ ...s, payment: m })); setErrors((s) => ({ ...s, payment: undefined })); }} className="mt-1 accent-foreground" data-testid={`radio-payment-${m}`} />
                <span><span className="block text-sm font-bold">{t(...PAYMENT[m]!)}</span><span className="block text-xs text-muted-foreground">{payHint[m]}</span></span>
              </label>
            ))}
            {errors.payment && <span className="block text-xs text-destructive" role="alert">{errors.payment}</span>}
          </fieldset>
          <Field label={t('ملاحظات إضافية', 'Additional notes')} optional error={errors.note}>
            <textarea className={`${inputCls} h-24 resize-none py-2.5`} maxLength={500} value={form.note} onChange={set('note')} data-testid="input-note" />
          </Field>
          {unavailable && <p className="text-sm text-destructive" role="alert">{t('بعض الكميات غير متوفرة. عدّل السلة أولاً.', 'Some quantities are unavailable. Update your cart first.')}</p>}
          {serverError && <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive" role="alert" data-testid="text-checkout-error">{serverError}</p>}
          <button className={`${btnPrimary} flex h-12 w-full`} disabled={busy || unavailable || cartQuery.isFetching} data-testid="button-confirm-purchase">
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {busy ? t('جارٍ إرسال الطلب...', 'Placing your order...') : t('تأكيد الشراء', 'Confirm Purchase')}
          </button>
        </form>
        <aside className="h-fit rounded-3xl bg-foreground p-5 text-background md:sticky md:top-24">
          <h2 className="font-display text-lg font-bold">{t('ملخص الطلب', 'Order summary')}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {lines.map((l) => (
              <li key={l.productId} className="flex justify-between gap-3"><span className="min-w-0">{l.quantity} × {lang === 'ar' ? l.nameArabic : l.nameEnglish}</span><span className="shrink-0 font-mono">{(l.price * l.quantity).toLocaleString('en-US')}</span></li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between border-t border-background/15 pt-4">
            <span className="text-background/70">{t('الإجمالي', 'Total')}</span>
            <span className="font-display text-2xl font-bold text-primary" data-testid="text-checkout-total">{money(total, lang)}</span>
          </div>
          <Link href="/cart" className="mt-3 inline-block text-xs text-background/70 underline">{t('تعديل السلة', 'Edit cart')}</Link>
        </aside>
      </div>
    </Shell>
  );
}
