import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useCreateOrder, type OrderInput } from '@workspace/api-client-react';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { BrandHeader, Field, PrimaryButton, Screen, formatMoney } from '@/components/shop-ui';
import { useColors } from '@/hooks/useColors';
import { useCartProducts, useStore, Txt } from '@/lib/store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';

const LAST_ORDER_KEY = 'voltura-mobile-last-order';
type Form = {
  name: string;
  region: string;
  address: string;
  phone: string;
  payment: 'cash_on_delivery' | 'bank_transfer' | '';
  note: string;
};
type FormErrors = Partial<Record<keyof Form, string>>;
type OrderConfirmation = {
  orderNumber: string;
  totalPrice: number;
  paymentMethod: 'cash_on_delivery' | 'bank_transfer';
  whatsappUrl?: string | null;
};

function newRequestId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

function toLocalLibyanPhone(value: string) {
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  let digits = value.replace(/[٠-٩]/g, (character) => String(arabic.indexOf(character))).replace(/\D/g, '');
  if (digits.startsWith('00218')) digits = digits.slice(2);
  if (digits.startsWith('218')) digits = digits.slice(3);
  else if (digits.startsWith('0')) digits = digits.slice(1);
  return /^9\d{8}$/.test(digits) ? `0${digits}` : null;
}

function apiErrorCode(error: unknown) {
  const apiError = error as { data?: { code?: string; error?: string }; status?: number };
  return apiError?.data?.code ?? (apiError?.status === 409 ? 'price_changed' : '');
}

export default function CheckoutScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, lang, isAr, lines, total, clear } = useStore();
  const inventory = useCartProducts();
  const orderMutation = useCreateOrder();
  const requestId = useRef(newRequestId());
  const [form, setForm] = useState<Form>({ name: '', region: '', address: '', phone: '', payment: '', note: '' });
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState('');
  const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

  const unavailable = lines.some((line) => line.quantity > line.stock);
  const update = (key: keyof Form, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const validate = () => {
    const next: FormErrors = {};
    if (form.name.trim().length < 2) next.name = t('أدخل اسمك الكامل.', 'Enter your full name.');
    if (form.region.trim().length < 2) next.region = t('أدخل المنطقة أو المدينة.', 'Enter your region or city.');
    if (form.address.trim().length < 5) next.address = t('أدخل الشارع أو أقرب نقطة دالة.', 'Enter a street or nearby landmark.');
    if (!toLocalLibyanPhone(form.phone)) next.phone = t('أدخل رقم هاتف ليبي صحيحاً مثل 0912345678.', 'Enter a valid Libyan mobile number, e.g. 0912345678.');
    if (!form.payment) next.payment = t('اختر طريقة الدفع.', 'Choose a payment method.');
    if (form.note.length > 500) next.note = t('الملاحظات طويلة جداً (500 حرف كحد أقصى).', 'Notes are too long (500 characters maximum).');
    return next;
  };

  const submit = async () => {
    setServerError('');
    const nextErrors = validate();
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || !form.payment || !lines.length) return;
    if (inventory.isError || inventory.isFetching || unavailable) return;
    const payload: OrderInput = {
      requestId: requestId.current,
      customerName: form.name.trim(),
      region: form.region.trim(),
      deliveryAddress: form.address.trim(),
      phone: toLocalLibyanPhone(form.phone)!,
      paymentMethod: form.payment,
      note: form.note.trim() || undefined,
      expectedTotalPrice: total,
      items: lines.map((line) => ({ productId: line.productId, quantity: line.quantity })),
    };
    try {
      const result = await orderMutation.mutateAsync({ data: payload });
      const order: OrderConfirmation = result;
      await AsyncStorage.setItem(LAST_ORDER_KEY, order.orderNumber).catch(() => undefined);
      setConfirmation(order);
      clear();
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      const code = apiErrorCode(error);
      setServerError(code === 'price_changed'
        ? t('تغيّرت الأسعار أو الكميات المتاحة. راجع سلتك ثم أكد الطلب مجدداً.', 'Prices or available quantities changed. Review your cart, then place the order again.')
        : code === 'insufficient_stock' || code === 'product_unavailable'
          ? t('لم تعد بعض الكميات متاحة. حدّث السلة قبل المتابعة.', 'Some items are no longer available. Update your cart before continuing.')
          : t('تعذر إرسال الطلب. سلتك محفوظة؛ تحقق من الاتصال وحاول مجدداً.', 'Could not place the order. Your cart is saved; check your connection and retry.'));
      if (code === 'price_changed' || code === 'insufficient_stock' || code === 'product_unavailable') void inventory.refetch();
    }
  };

  if (confirmation) {
    return (
      <Screen>
        <BrandHeader subtitle={t('تم استلام طلبك', 'Order received')} />
        <View style={styles.confirmPage}>
          <View style={[styles.confirmCard, { backgroundColor: colors.foreground }]}>
            <View style={[styles.confirmIcon, { backgroundColor: colors.primary }]}><Feather name="check" size={26} color={colors.primaryForeground} /></View>
            <Txt weight="bold" style={[styles.confirmTitle, { color: colors.background }]}>{t('تم استلام طلبك بنجاح', 'Your order was received')}</Txt>
            <Txt style={[styles.confirmCopy, { color: colors.background }]}>{t('سيراجع فريق المتجر طلبك ويتواصل معك للتأكيد.', 'The store team will review your order and contact you to confirm.')}</Txt>
            <View style={[styles.codeBox, { backgroundColor: colors.card }]}>
              <Txt weight="bold" style={{ color: colors.primary, fontSize: 10, letterSpacing: 1.5 }}>{t('رمز تتبع الطلب', 'ORDER TRACKING CODE')}</Txt>
              <Txt weight="bold" selectable style={[styles.orderCode, { color: colors.foreground }]}>{confirmation.orderNumber}</Txt>
              <Txt style={{ color: colors.mutedForeground, fontSize: 11 }}>{t('احتفظ بهذا الرمز لمتابعة حالة طلبك.', 'Keep this code to follow your order.')}</Txt>
            </View>
            <View style={[styles.totalRow, { direction: isAr ? 'rtl' : 'ltr' }]}>
              <Txt style={{ color: colors.background, opacity: 0.72 }}>{t('الإجمالي', 'Total')}</Txt>
              <Txt weight="bold" style={{ color: colors.background }}>{formatMoney(confirmation.totalPrice, lang)}</Txt>
            </View>
            <Txt style={{ color: colors.background, opacity: 0.72, fontSize: 12 }}>
              {confirmation.paymentMethod === 'cash_on_delivery' ? t('الدفع نقداً عند الاستلام', 'Cash on delivery') : t('سنتواصل معك لتفاصيل التحويل المصرفي.', 'We will contact you with bank transfer details.')}
            </Txt>
            <PrimaryButton
              title={t('تتبع الطلب', 'Track this order')}
              icon="package"
              onPress={() => router.replace({ pathname: '/(tabs)/track', params: { q: confirmation.orderNumber } })}
              testID="button-confirmation-track"
            />
            {confirmation.whatsappUrl ? (
              <Pressable onPress={() => void Linking.openURL(confirmation.whatsappUrl!).catch(() => Alert.alert(t('تعذر فتح واتساب', 'Could not open WhatsApp')))} testID="button-contact-whatsapp" style={styles.whatsappButton}>
                <Feather name="message-circle" size={17} color={colors.background} />
                <Txt weight="semibold" style={{ color: colors.background }}>{t('تواصل عبر واتساب', 'Contact on WhatsApp')}</Txt>
              </Pressable>
            ) : null}
            <Pressable onPress={() => router.replace('/(tabs)/shop')} testID="button-continue-shopping">
              <Txt style={[styles.continueShopping, { color: colors.background }]}>{t('متابعة التسوق', 'Continue shopping')}</Txt>
            </Pressable>
          </View>
        </View>
      </Screen>
    );
  }

  if (!lines.length) {
    return (
      <Screen>
        <BrandHeader subtitle={t('إتمام الشراء', 'Checkout')} />
        <View style={styles.emptyCheckout}>
          <Feather name="shopping-bag" size={27} color={colors.mutedForeground} />
          <Txt weight="bold" style={{ fontSize: 18 }}>{t('سلتك فارغة', 'Your cart is empty')}</Txt>
          <PrimaryButton title={t('تصفح المنتجات', 'Browse products')} onPress={() => router.replace('/(tabs)/shop')} icon="arrow-up-right" />
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <BrandHeader subtitle={t('إتمام الشراء كضيف', 'Guest checkout')} />
      <KeyboardAwareScrollViewCompat
        bottomOffset={24}
        contentContainerStyle={[styles.formContent, { paddingBottom: Platform.OS === 'web' ? 34 : insets.bottom + 35 }]}
      >
        <View style={[styles.titleRow, { direction: isAr ? 'rtl' : 'ltr' }]}>
          <View>
            <Txt weight="bold" style={styles.title}>{t('بيانات التوصيل', 'Delivery details')}</Txt>
            <Txt style={{ color: colors.mutedForeground, fontSize: 12 }}>{t('لا تحتاج إلى إنشاء حساب.', 'No account required.')}</Txt>
          </View>
          <Pressable onPress={() => router.back()} testID="button-edit-cart" style={styles.editCart}>
            <Feather name="edit-2" size={13} color={colors.mutedForeground} />
            <Txt weight="semibold" style={{ color: colors.mutedForeground, fontSize: 11 }}>{t('تعديل السلة', 'Edit cart')}</Txt>
          </Pressable>
        </View>

        <Field label={t('الاسم الكامل', 'Full name')} value={form.name} onChangeText={(value) => update('name', value)} autoComplete="name" error={errors.name} testID="input-checkout-name" />
        <Field label={t('المنطقة / المدينة', 'Region / city')} value={form.region} onChangeText={(value) => update('region', value)} autoComplete="postal-address-locality" error={errors.region} testID="input-checkout-region" />
        <Field label={t('عنوان التوصيل بالتفصيل', 'Delivery address')} value={form.address} onChangeText={(value) => update('address', value)} placeholder={t('الشارع، المبنى، أو أقرب نقطة دالة', 'Street, building, or nearby landmark')} autoComplete="street-address" error={errors.address} testID="input-checkout-address" />
        <Field label={t('رقم الهاتف', 'Phone number')} value={form.phone} onChangeText={(value) => update('phone', value.replace(/[^\d+٠-٩\s]/g, ''))} placeholder="09XXXXXXXX" keyboardType="phone-pad" autoComplete="tel" error={errors.phone} testID="input-checkout-phone" />

        <View style={styles.paymentGroup}>
          <Txt weight="semibold" style={styles.fieldLabel}>{t('طريقة الدفع', 'Payment method')}</Txt>
          {([
            { value: 'cash_on_delivery', title: t('الدفع عند الاستلام', 'Cash on delivery'), detail: t('ادفع للمندوب عند استلام طلبك.', 'Pay the courier when your order arrives.'), icon: 'truck' as const },
            { value: 'bank_transfer', title: t('تحويل مصرفي', 'Bank transfer'), detail: t('سنتواصل معك لتزويدك بالتفاصيل.', 'We will contact you with transfer details.'), icon: 'credit-card' as const },
          ]).map((payment) => {
            const active = form.payment === payment.value;
            return (
              <Pressable
                key={payment.value}
                onPress={() => update('payment', payment.value)}
                testID={`payment-${payment.value}`}
                style={[styles.paymentCard, { backgroundColor: colors.card, borderColor: active ? colors.foreground : colors.border, direction: isAr ? 'rtl' : 'ltr' }]}
              >
                <View style={[styles.paymentIcon, { backgroundColor: active ? colors.primary : colors.muted }]}><Feather name={payment.icon} size={17} color={colors.foreground} /></View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Txt weight="semibold" style={{ fontSize: 13 }}>{payment.title}</Txt>
                  <Txt style={{ color: colors.mutedForeground, fontSize: 11 }}>{payment.detail}</Txt>
                </View>
                <View style={[styles.radio, { borderColor: active ? colors.foreground : colors.border }]}>{active ? <View style={[styles.radioDot, { backgroundColor: colors.foreground }]} /> : null}</View>
              </Pressable>
            );
          })}
          {errors.payment ? <Txt style={{ color: colors.destructive, fontSize: 12 }}>{errors.payment}</Txt> : null}
        </View>

        <Field label={t('ملاحظات إضافية (اختياري)', 'Additional notes (optional)')} value={form.note} onChangeText={(value) => update('note', value)} multiline maxLength={500} error={errors.note} style={styles.noteInput} testID="input-checkout-note" />

        <View style={[styles.summary, { backgroundColor: colors.muted }]}>
          <View style={[styles.totalRow, { direction: isAr ? 'rtl' : 'ltr' }]}>
            <Txt style={{ color: colors.mutedForeground }}>{t('الإجمالي الحالي', 'Current total')}</Txt>
            <Txt weight="bold" style={styles.totalPrice}>{formatMoney(total, lang)}</Txt>
          </View>
          {inventory.isError ? (
            <Pressable onPress={() => void inventory.refetch()} testID="button-refresh-checkout">
              <Txt weight="semibold" style={{ color: colors.accent, fontSize: 12 }}>{t('تعذر تحديث المخزون. اضغط لإعادة المحاولة.', 'Stock check failed. Tap to retry.')}</Txt>
            </Pressable>
          ) : inventory.isFetching ? (
            <Txt style={{ color: colors.mutedForeground, fontSize: 11 }}>{t('جارٍ التحقق من الأسعار والمخزون...', 'Checking current prices and stock...')}</Txt>
          ) : null}
        </View>
        {unavailable ? <Txt style={{ color: colors.accent, fontSize: 12 }}>{t('بعض الكميات لم تعد متاحة. عدّل سلتك قبل المتابعة.', 'Some quantities are no longer available. Adjust your cart before placing the order.')}</Txt> : null}
        {serverError ? (
          <View style={[styles.serverError, { backgroundColor: colors.muted }]}>
            <Feather name="alert-circle" size={17} color={colors.accent} />
            <Txt style={{ color: colors.foreground, fontSize: 12, flex: 1 }}>{serverError}</Txt>
          </View>
        ) : null}
        <PrimaryButton
          title={orderMutation.isPending ? t('جارٍ إرسال الطلب...', 'Placing your order...') : t('تأكيد الشراء', 'Place order')}
          busy={orderMutation.isPending}
          disabled={unavailable || inventory.isError || inventory.isFetching}
          onPress={() => void submit()}
          icon="check"
          testID="button-submit-order"
        />
        <Txt style={{ color: colors.mutedForeground, fontSize: 10, textAlign: 'center', lineHeight: 16 }}>{t('سيتم تأكيد السعر والتوفر من المتجر قبل حفظ الطلب.', 'The store rechecks price and availability before saving your order.')}</Txt>
      </KeyboardAwareScrollViewCompat>
    </Screen>
  );
}

const styles = StyleSheet.create({
  formContent: { padding: 17, gap: 16 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  title: { fontSize: 22 },
  editCart: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 6 },
  fieldLabel: { fontSize: 13 },
  paymentGroup: { gap: 9 },
  paymentCard: { borderWidth: 1, borderRadius: 17, padding: 12, minHeight: 70, flexDirection: 'row', alignItems: 'center', gap: 10 },
  paymentIcon: { width: 39, height: 39, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  radio: { width: 19, height: 19, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 9, height: 9, borderRadius: 5 },
  noteInput: { height: 100, textAlignVertical: 'top', paddingTop: 12 },
  summary: { padding: 14, borderRadius: 17, gap: 10 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalPrice: { fontSize: 17 },
  serverError: { padding: 12, borderRadius: 13, flexDirection: 'row', alignItems: 'center', gap: 8 },
  confirmPage: { flex: 1, justifyContent: 'center', padding: 17 },
  confirmCard: { borderRadius: 26, padding: 22, gap: 15, alignItems: 'center' },
  confirmIcon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  confirmTitle: { fontSize: 21, textAlign: 'center' },
  confirmCopy: { opacity: 0.72, textAlign: 'center', fontSize: 12, lineHeight: 19 },
  codeBox: { width: '100%', borderRadius: 18, padding: 15, alignItems: 'center', gap: 8 },
  orderCode: { fontSize: 25, textAlign: 'center', letterSpacing: 1.2 },
  whatsappButton: { minHeight: 40, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  continueShopping: { textDecorationLine: 'underline', opacity: 0.72, fontSize: 12 },
  emptyCheckout: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
});
