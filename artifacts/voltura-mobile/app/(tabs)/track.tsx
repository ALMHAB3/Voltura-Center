import { useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useTrackOrders, type OrderTracking } from '@workspace/api-client-react';
import { BrandHeader, Screen } from '@/components/shop-ui';
import { useColors } from '@/hooks/useColors';
import { useStore, Txt } from '@/lib/store';

const LAST_ORDER_KEY = 'voltura-mobile-last-order';

function statusCopy(status: string, isAr: boolean) {
  const labels: Record<string, [string, string]> = {
    pending: ['بانتظار الموافقة', 'Awaiting approval'],
    approved: ['تمت الموافقة · قيد التجهيز', 'Approved · In preparation'],
    shipped: ['مع شركة التوصيل', 'With the delivery company'],
    completed: ['تم التسليم', 'Delivered'],
    returned: ['مرتجع', 'Returned'],
    rejected: ['مرفوض / ملغي', 'Rejected / cancelled'],
  };
  const hints: Record<string, [string, string]> = {
    pending: ['استلمنا طلبك وسيراجعه فريق المتجر قريباً.', 'We received your order. The store team will review it shortly.'],
    approved: ['تمت الموافقة على طلبك ونقوم بتجهيزه الآن.', 'Your order is approved and being prepared.'],
    shipped: ['سُلّم طلبك لشركة التوصيل وهو في الطريق إليك.', 'Your order is with the delivery company and on its way.'],
    completed: ['تم تسليم طلبك. شكراً لتسوقك من فولتورا سنتر.', 'Your order has been delivered. Thank you for shopping with Voltura.'],
    returned: ['تم إرجاع هذا الطلب. تواصل معنا للمساعدة.', 'This order was returned. Contact the store if you need help.'],
    rejected: ['تم رفض أو إلغاء الطلب وأُعيدت الكميات إلى المخزون.', 'This order was cancelled and its items were restocked.'],
  };
  return {
    label: labels[status]?.[isAr ? 0 : 1] ?? (isAr ? 'حالة الطلب' : 'Order status'),
    hint: hints[status]?.[isAr ? 0 : 1] ?? (isAr ? 'تواصل مع المتجر لمزيد من المعلومات.' : 'Contact the store for more information.'),
  };
}

function OrderCard({ order, isAr }: { order: OrderTracking; isAr: boolean }) {
  const colors = useColors();
  const { t, lang } = useStore();
  const stages = ['pending', 'approved', 'shipped', 'completed'];
  const currentIndex = stages.indexOf(order.status);
  const finalState = order.status === 'rejected' || order.status === 'returned';
  const copy = statusCopy(order.status, isAr);
  const date = new Date(order.updatedAt);
  return (
    <View style={[styles.orderCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={[styles.orderTop, { direction: isAr ? 'rtl' : 'ltr' }]}>
        <View>
          <Txt weight="bold" style={styles.orderNumber} selectable>{order.orderNumber}</Txt>
          <Txt style={{ color: colors.mutedForeground, fontSize: 11, marginTop: 4 }}>
            {date.toLocaleString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB')}
          </Txt>
        </View>
        <View style={[styles.statusBadge, { backgroundColor: finalState ? colors.muted : colors.primary }]}>
          <Txt weight="bold" style={{ fontSize: 10 }}>{copy.label}</Txt>
        </View>
      </View>
      <View style={[styles.statusPanel, { backgroundColor: colors.muted, direction: isAr ? 'rtl' : 'ltr' }]}>
        <Feather name={order.status === 'completed' ? 'check-circle' : finalState ? 'alert-circle' : 'truck'} size={18} color={finalState ? colors.accent : colors.foreground} />
        <Txt style={[styles.statusHint, { color: colors.foreground }]}>{copy.hint}</Txt>
      </View>
      {!finalState ? (
        <View style={[styles.progress, { direction: isAr ? 'rtl' : 'ltr' }]}>
          {stages.map((stage, index) => {
            const active = index <= currentIndex;
            return (
              <View key={stage} style={styles.progressStep}>
                <View style={[styles.progressDot, { backgroundColor: active ? colors.primary : colors.border }]} />
                <Txt style={{ fontSize: 9, color: active ? colors.foreground : colors.mutedForeground, textAlign: 'center' }}>
                  {statusCopy(stage, isAr).label.split(' · ')[0]}
                </Txt>
              </View>
            );
          })}
        </View>
      ) : null}
      <View style={[styles.items, { borderTopColor: colors.border }]}>
        {order.items.map((item, index) => (
          <View key={`${item.productName}-${index}`} style={[styles.itemRow, { direction: isAr ? 'rtl' : 'ltr' }]}>
            <Txt style={{ flex: 1, fontSize: 12 }} numberOfLines={2}>{item.productName}</Txt>
            <Txt weight="semibold" style={{ color: colors.mutedForeground, fontSize: 11 }}>× {item.quantity}</Txt>
          </View>
        ))}
      </View>
      <View style={[styles.totalRow, { direction: isAr ? 'rtl' : 'ltr' }]}>
        <Txt style={{ color: colors.mutedForeground, fontSize: 12 }}>{t('الإجمالي', 'Total')}</Txt>
        <Txt weight="bold">{`${order.totalPrice.toLocaleString('en-US')} ${lang === 'ar' ? 'د.ل' : 'LYD'}`}</Txt>
      </View>
    </View>
  );
}

export default function TrackScreen() {
  const colors = useColors();
  const route = useLocalSearchParams<{ q?: string }>();
  const { t, isAr } = useStore();
  const routeCode = typeof route.q === 'string' ? route.q : '';
  const [input, setInput] = useState(routeCode);
  const [query, setQuery] = useState(routeCode.trim());
  const result = useTrackOrders(
    { q: query },
    { query: { enabled: query.length > 0, refetchInterval: query.length > 0 ? 15_000 : false, retry: false } },
  );

  useEffect(() => {
    if (routeCode.trim()) {
      setInput(routeCode);
      setQuery(routeCode.trim());
    } else {
      void AsyncStorage.getItem(LAST_ORDER_KEY).then((lastOrder) => {
        if (lastOrder) {
          setInput(lastOrder);
          setQuery(lastOrder);
        }
      }).catch(() => undefined);
    }
  }, [routeCode]);

  const submit = () => {
    const normalized = input.trim();
    setQuery(normalized);
  };

  return (
    <Screen>
      <BrandHeader subtitle={t('تابع طلبك بدون حساب', 'Follow an order without an account')} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={result.isRefetching} onRefresh={() => { if (query) void result.refetch(); }} tintColor={colors.foreground} />}
      >
        <View style={[styles.intro, { direction: isAr ? 'rtl' : 'ltr' }]}>
          <View style={[styles.trackIcon, { backgroundColor: colors.primary }]}><Feather name="package" size={22} color={colors.primaryForeground} /></View>
          <Txt weight="bold" style={styles.title}>{t('تتبع طلبك', 'Track your order')}</Txt>
          <Txt style={[styles.copy, { color: colors.mutedForeground }]}>{t('أدخل رمز التتبع الموجود في تأكيد طلبك.', 'Enter the tracking code from your order confirmation.')}</Txt>
        </View>
        <View style={[styles.searchBox, { backgroundColor: colors.card, borderColor: colors.border, direction: 'ltr' }]}>
          <Feather name="hash" size={17} color={colors.mutedForeground} />
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="VC-XXXXXXXX"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="search"
            onSubmitEditing={submit}
            testID="input-track-code"
            style={[styles.trackInput, { color: colors.foreground, fontFamily: isAr ? 'IBMPlexSansArabic_500Medium' : 'ReadexPro_500Medium' }]}
          />
          <Pressable onPress={submit} accessibilityRole="button" accessibilityLabel={t('بحث', 'Search')} testID="button-track-search" style={({ pressed }) => [styles.searchButton, { backgroundColor: colors.foreground }, pressed && styles.pressed]}>
            <Feather name="arrow-right" size={17} color={colors.background} />
          </Pressable>
        </View>
        <View style={[styles.privacy, { backgroundColor: colors.muted, direction: isAr ? 'rtl' : 'ltr' }]}>
          <Feather name="shield" size={16} color={colors.mutedForeground} />
          <Txt style={{ color: colors.mutedForeground, flex: 1, fontSize: 11, lineHeight: 17 }}>{t('لحماية خصوصيتك، البحث برمز التتبع فقط. لا يمكن البحث برقم الهاتف.', 'For your privacy, tracking codes only. Phone-only lookup is unavailable.')}</Txt>
        </View>

        {result.isLoading ? <View style={styles.loading}><ActivityIndicator color={colors.foreground} /></View> : null}
        {result.isError && query ? (
          <View style={[styles.resultError, { backgroundColor: colors.muted }]}>
            <Feather name="alert-circle" size={18} color={colors.accent} />
            <Txt style={{ flex: 1, fontSize: 12 }}>{t('لم نتمكن من العثور على طلب بهذا الرمز. تحقق منه وحاول مجدداً.', 'We could not find an order with that code. Check it and try again.')}</Txt>
          </View>
        ) : null}
        {!result.isLoading && !result.isError && query && result.data?.length === 0 ? (
          <View style={[styles.resultError, { backgroundColor: colors.muted }]}>
            <Feather name="search" size={18} color={colors.mutedForeground} />
            <Txt style={{ flex: 1, fontSize: 12 }}>{t('لا توجد طلبات مطابقة لرمز التتبع.', 'No orders match that tracking code.')}</Txt>
          </View>
        ) : null}
        {result.data?.map((order) => <OrderCard key={order.orderNumber} order={order} isAr={isAr} />)}
        {query && result.data?.length ? (
          <View style={[styles.refreshNote, { direction: isAr ? 'rtl' : 'ltr' }]}>
            <Feather name="radio" size={13} color={colors.mutedForeground} />
            <Txt style={{ fontSize: 11, color: colors.mutedForeground }}>{t('تُحدّث الحالة تلقائياً كل 15 ثانية.', 'Status refreshes automatically every 15 seconds.')}</Txt>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 17, paddingBottom: 110, gap: 14 },
  intro: { alignItems: 'flex-start', gap: 8, paddingTop: 6, paddingBottom: 3 },
  trackIcon: { width: 47, height: 47, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginBottom: 3 },
  title: { fontSize: 24 },
  copy: { fontSize: 13, lineHeight: 20 },
  searchBox: { minHeight: 53, borderWidth: 1, borderRadius: 17, paddingLeft: 13, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 9 },
  trackInput: { flex: 1, height: 48, fontSize: 15, fontFamily: 'ReadexPro_500Medium' },
  searchButton: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  privacy: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, borderRadius: 14 },
  loading: { padding: 24 },
  resultError: { minHeight: 52, borderRadius: 14, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 9 },
  orderCard: { borderWidth: 1, borderRadius: 21, padding: 15, gap: 14, marginTop: 4 },
  orderTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  orderNumber: { fontSize: 16, letterSpacing: 0.5, textAlign: 'left' },
  statusBadge: { borderRadius: 13, paddingHorizontal: 10, paddingVertical: 6, maxWidth: 158 },
  statusPanel: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 11, borderRadius: 14 },
  statusHint: { flex: 1, fontSize: 12, lineHeight: 18 },
  progress: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 5, paddingVertical: 4 },
  progressStep: { flex: 1, alignItems: 'center', gap: 6 },
  progressDot: { width: 10, height: 10, borderRadius: 5 },
  items: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 9, gap: 8 },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  refreshNote: { flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center', paddingVertical: 4 },
  pressed: { opacity: 0.8 },
});
