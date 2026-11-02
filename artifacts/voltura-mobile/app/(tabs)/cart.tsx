import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { BrandHeader, EmptyState, PrimaryButton, Screen, formatMoney, imageUri } from '@/components/shop-ui';
import { useColors } from '@/hooks/useColors';
import { useCartProducts, useStore, Txt } from '@/lib/store';

export default function CartScreen() {
  const colors = useColors();
  const router = useRouter();
  const { lang, isAr, t, lines, total, setQuantity, remove, clear } = useStore();
  const products = useCartProducts();
  const unavailable = lines.some((line) => line.quantity > line.stock);

  return (
    <Screen>
      <BrandHeader subtitle={t('مراجعة تجهيزك', 'Review your setup')} />
      {lines.length === 0 ? (
        <EmptyState
          icon="shopping-bag"
          title={t('سلتك فارغة', 'Your cart is empty')}
          message={t('ابدأ باختيار قطع تناسب تجهيزاتك.', 'Find the gear that fits your setup.')}
          action={<PrimaryButton title={t('تصفح المنتجات', 'Browse products')} onPress={() => router.push('/(tabs)/shop')} icon="arrow-up-right" testID="button-browse-empty-cart" />}
        />
      ) : (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
          <View style={[styles.headingRow, { direction: isAr ? 'rtl' : 'ltr' }]}>
            <View>
              <Txt weight="bold" style={styles.title}>{t('سلة التسوق', 'Your cart')}</Txt>
              <Txt style={{ color: colors.mutedForeground, fontSize: 12 }}>{t(`${lines.length} منتجات`, `${lines.length} products`)}</Txt>
            </View>
            <Pressable onPress={clear} accessibilityRole="button" testID="button-clear-cart" style={({ pressed }) => [styles.clearButton, pressed && styles.pressed]}>
              <Feather name="trash-2" size={15} color={colors.accent} />
              <Txt weight="semibold" style={{ color: colors.accent, fontSize: 12 }}>{t('تفريغ', 'Clear')}</Txt>
            </Pressable>
          </View>

          {products.isError && (
            <View style={[styles.warning, { backgroundColor: colors.muted }]}>
              <Feather name="wifi-off" size={15} color={colors.accent} />
              <Txt style={{ fontSize: 12, flex: 1 }}>{t('تعذر تحديث الأسعار والمخزون. أعد المحاولة قبل إتمام الشراء.', 'Prices and stock could not be refreshed. Retry before checkout.')}</Txt>
              <Pressable onPress={() => void products.refetch()} testID="button-refresh-cart"><Txt weight="bold" style={{ color: colors.accent }}>{t('إعادة', 'Retry')}</Txt></Pressable>
            </View>
          )}

          {lines.map((line) => {
            const name = lang === 'ar' ? line.nameArabic : line.nameEnglish;
            const photo = imageUri(line.imageUrl);
            const overStock = line.quantity > line.stock;
            return (
              <View key={line.productId} style={[styles.lineCard, { backgroundColor: colors.card, borderColor: colors.border, direction: isAr ? 'rtl' : 'ltr' }]}>
                <Image source={photo ? { uri: photo } : require('@/assets/images/headset.webp')} style={[styles.lineImage, { backgroundColor: colors.foreground }]} contentFit="cover" />
                <View style={styles.lineDetails}>
                  <View style={[styles.lineTop, { direction: isAr ? 'rtl' : 'ltr' }]}>
                    <View style={{ flex: 1 }}>
                      <Txt weight="semibold" numberOfLines={2} style={styles.lineName}>{name}</Txt>
                      <Txt style={{ color: colors.mutedForeground, fontSize: 11, marginTop: 3 }}>{formatMoney(line.price, lang)}</Txt>
                    </View>
                    <Pressable onPress={() => remove(line.productId)} accessibilityLabel={t('حذف المنتج', 'Remove item')} testID={`button-remove-${line.productId}`} hitSlop={8}>
                      <Feather name="x" size={17} color={colors.mutedForeground} />
                    </Pressable>
                  </View>
                  <View style={[styles.lineBottom, { direction: isAr ? 'rtl' : 'ltr' }]}>
                    <View style={[styles.quantity, { backgroundColor: colors.muted }]}>
                      <Pressable
                        onPress={() => setQuantity(line.productId, line.quantity - 1)}
                        accessibilityLabel={t('تقليل الكمية', 'Decrease quantity')}
                        testID={`button-decrease-${line.productId}`}
                        style={styles.quantityButton}
                      >
                        <Feather name="minus" size={14} color={colors.foreground} />
                      </Pressable>
                      <Txt weight="bold" style={styles.quantityValue}>{line.quantity}</Txt>
                      <Pressable
                        onPress={() => setQuantity(line.productId, line.quantity + 1)}
                        disabled={line.quantity >= Math.min(line.stock, 25)}
                        accessibilityLabel={t('زيادة الكمية', 'Increase quantity')}
                        testID={`button-increase-${line.productId}`}
                        style={styles.quantityButton}
                      >
                        <Feather name="plus" size={14} color={colors.foreground} />
                      </Pressable>
                    </View>
                    <Txt weight="bold" style={styles.lineTotal}>{formatMoney(line.price * line.quantity, lang)}</Txt>
                  </View>
                  {overStock && <Txt style={{ color: colors.accent, fontSize: 11, marginTop: 5 }}>{line.stock === 0 ? t('هذا المنتج غير متوفر الآن.', 'This product is no longer available.') : t(`المتاح ${line.stock} فقط. عدّل الكمية.`, `Only ${line.stock} available. Adjust quantity.`)}</Txt>}
                </View>
              </View>
            );
          })}

          <View style={[styles.summary, { backgroundColor: colors.foreground }]}>
            <Txt weight="bold" style={{ color: colors.background, fontSize: 18 }}>{t('ملخص الطلب', 'Order summary')}</Txt>
            <View style={[styles.summaryRow, { direction: isAr ? 'rtl' : 'ltr' }]}>
              <Txt style={{ color: colors.background, opacity: 0.75 }}>{t('المجموع الفرعي', 'Subtotal')}</Txt>
              <Txt weight="bold" style={{ color: colors.background }}>{formatMoney(total, lang)}</Txt>
            </View>
            <View style={[styles.summaryRow, { direction: isAr ? 'rtl' : 'ltr' }]}>
              <Txt style={{ color: colors.background, opacity: 0.75 }}>{t('التوصيل', 'Delivery')}</Txt>
              <Txt weight="semibold" style={{ color: colors.primary }}>{t('يؤكد عند الطلب', 'Confirmed at order')}</Txt>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.background, opacity: 0.2 }]} />
            <View style={[styles.summaryRow, { direction: isAr ? 'rtl' : 'ltr' }]}>
              <Txt weight="bold" style={{ color: colors.background, fontSize: 16 }}>{t('الإجمالي الحالي', 'Current total')}</Txt>
              <Txt weight="bold" style={{ color: colors.primary, fontSize: 17 }}>{formatMoney(total, lang)}</Txt>
            </View>
            <Txt style={{ color: colors.background, opacity: 0.65, fontSize: 11, lineHeight: 18 }}>{t('سيتم التحقق من السعر والتوفر النهائيين عند تأكيد الطلب.', 'Final price and availability are verified when your order is placed.')}</Txt>
          </View>
          <PrimaryButton
            title={t('متابعة إلى إتمام الشراء', 'Continue to checkout')}
            onPress={() => router.push('/checkout')}
            disabled={unavailable || products.isFetching || products.isError}
            busy={products.isFetching}
            icon="arrow-up-right"
            testID="button-checkout"
          />
          {unavailable && <Txt style={{ color: colors.accent, fontSize: 12, textAlign: 'center' }}>{t('راجع الكميات غير المتاحة قبل المتابعة.', 'Adjust unavailable quantities before continuing.')}</Txt>}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 110, gap: 13 },
  headingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  title: { fontSize: 23 },
  clearButton: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 8 },
  lineCard: { borderWidth: 1, borderRadius: 19, padding: 10, flexDirection: 'row', gap: 11 },
  lineImage: { width: 88, height: 88, borderRadius: 14 },
  lineDetails: { flex: 1, justifyContent: 'space-between', paddingVertical: 2 },
  lineTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  lineName: { fontSize: 13, lineHeight: 19 },
  lineBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 9 },
  quantity: { height: 33, borderRadius: 17, flexDirection: 'row', alignItems: 'center' },
  quantityButton: { width: 33, height: 33, alignItems: 'center', justifyContent: 'center' },
  quantityValue: { minWidth: 20, textAlign: 'center', fontSize: 12 },
  lineTotal: { fontSize: 12 },
  warning: { flexDirection: 'row', alignItems: 'center', gap: 9, borderRadius: 14, padding: 11 },
  summary: { borderRadius: 22, padding: 18, gap: 14, marginTop: 3 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  divider: { height: StyleSheet.hairlineWidth },
  pressed: { opacity: 0.75 },
});
