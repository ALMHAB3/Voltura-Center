import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useListCategories, useListProducts } from '@workspace/api-client-react';
import { BrandHeader, ProductCard, Screen, SectionTitle } from '@/components/shop-ui';
import { useColors } from '@/hooks/useColors';
import { useStore, Txt } from '@/lib/store';

export default function HomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const { lang, isAr, t } = useStore();
  const categories = useListCategories();
  const trending = useListProducts({ trending: true, limit: 8 });

  return (
    <Screen>
      <BrandHeader subtitle={t('تجهيزات ألعاب ومكتب', 'Gaming & desk setup')} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={<RefreshControl refreshing={trending.isRefetching || categories.isRefetching} onRefresh={() => { void trending.refetch(); void categories.refetch(); }} tintColor={colors.foreground} />}
        contentContainerStyle={styles.content}
      >
        <View style={[styles.hero, { backgroundColor: colors.foreground }]}>
          <Image source={require('@/assets/images/hero.webp')} style={StyleSheet.absoluteFill} contentFit="cover" />
          <View style={[styles.heroShade, { backgroundColor: colors.foreground, opacity: 0.58 }]} />
          <View style={[styles.heroContent, { direction: isAr ? 'rtl' : 'ltr' }]}>
            <View style={[styles.deliveryChip, { backgroundColor: colors.primary }]}>
              <Feather name="truck" size={13} color={colors.primaryForeground} />
              <Txt weight="bold" style={{ color: colors.primaryForeground, fontSize: 10 }}>{t('التوصيل داخل ليبيا', 'DELIVERY ACROSS LIBYA')}</Txt>
            </View>
            <Txt weight="bold" style={[styles.heroTitle, { color: colors.background }]}>{t('طوّر مكتبك.', 'Level up your desk.')}</Txt>
            <Txt style={[styles.heroCopy, { color: colors.background }]}>{t('سماعات وماوسات ولوحات مفاتيح تكمل تجهيزات ألعابك. اختر بثقة وادفع عند الاستلام.', 'Headsets, mice and keyboards for your gaming setup. Shop with confidence and pay on delivery.')}</Txt>
            <Pressable
              onPress={() => router.push('/(tabs)/shop')}
              accessibilityRole="button"
              testID="button-shop-now"
              style={({ pressed }) => [styles.heroButton, { backgroundColor: colors.primary }, pressed && styles.pressed]}
            >
              <Txt weight="bold" style={{ color: colors.primaryForeground }}>{t('تسوّق الآن', 'Shop now')}</Txt>
              <Feather name={isAr ? 'arrow-up-left' : 'arrow-up-right'} size={17} color={colors.primaryForeground} />
            </Pressable>
          </View>
          <View style={[styles.heroIndex, { backgroundColor: colors.accent }]}><Txt weight="bold" style={{ color: colors.accentForeground, fontSize: 10 }}>01 / 03</Txt></View>
        </View>

        <View style={styles.section}>
          <SectionTitle title={t('تسوّق حسب الفئة', 'Shop by category')} action={t('عرض الكل', 'See all')} onAction={() => router.push('/(tabs)/shop')} />
          {categories.isLoading ? (
            <View style={styles.loading}><ActivityIndicator color={colors.foreground} /></View>
          ) : categories.isError ? (
            <Pressable onPress={() => void categories.refetch()} style={styles.retry}><Txt weight="semibold">{t('تعذر تحميل الفئات · أعد المحاولة', 'Could not load categories · Retry')}</Txt></Pressable>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryList}>
              {categories.data?.map((category, index) => (
                <Pressable
                  key={category.id}
                  onPress={() => router.push({ pathname: '/(tabs)/shop', params: { category: category.id } })}
                  testID={`category-${category.slug}`}
                  style={({ pressed }) => [styles.categoryCard, { backgroundColor: colors.card, borderColor: colors.border }, pressed && styles.pressed]}
                >
                  <View style={[styles.categoryNumber, { backgroundColor: index % 2 ? colors.muted : colors.primary }]}>
                    <Txt weight="bold" style={{ fontSize: 11 }}>{String(index + 1).padStart(2, '0')}</Txt>
                  </View>
                  <Txt weight="semibold" numberOfLines={2} style={styles.categoryName}>{lang === 'ar' ? category.nameArabic : category.nameEnglish}</Txt>
                  <Feather name={isAr ? 'arrow-left' : 'arrow-right'} size={15} color={colors.mutedForeground} />
                </Pressable>
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.section}>
          <SectionTitle title={t('الأكثر رواجاً', 'Trending now')} action={t('كل المنتجات', 'All products')} onAction={() => router.push('/(tabs)/shop')} />
          {trending.isLoading ? <View style={styles.loading}><ActivityIndicator color={colors.foreground} /></View> : null}
          {trending.isError ? (
            <Pressable onPress={() => void trending.refetch()} style={styles.retry}><Txt weight="semibold">{t('تعذر تحميل المنتجات · أعد المحاولة', 'Could not load products · Retry')}</Txt></Pressable>
          ) : (
            <View style={[styles.productGrid, { direction: isAr ? 'rtl' : 'ltr' }]}>
              {trending.data?.items.slice(0, 4).map((product) => <ProductCard key={product.id} product={product} />)}
              {!trending.isLoading && trending.data?.items.length === 0 ? (
                <Txt style={{ color: colors.mutedForeground }}>{t('لا توجد منتجات رائجة حالياً.', 'No trending products right now.')}</Txt>
              ) : null}
            </View>
          )}
        </View>

        <View style={[styles.promiseCard, { backgroundColor: colors.foreground, direction: isAr ? 'rtl' : 'ltr' }]}>
          <View style={[styles.promiseIcon, { backgroundColor: colors.primary }]}><Feather name="package" size={19} color={colors.primaryForeground} /></View>
          <View style={styles.promiseText}>
            <Txt weight="bold" style={{ color: colors.background, fontSize: 16 }}>{t('تتبع طلبك بسهولة', 'Track every order')}</Txt>
            <Txt style={{ color: colors.background, opacity: 0.72, fontSize: 12, lineHeight: 19 }}>{t('بدون حساب. استخدم رمز التتبع من تأكيد طلبك.', 'No account needed. Use the tracking code from your confirmation.')}</Txt>
          </View>
          <Pressable onPress={() => router.push('/(tabs)/track')} hitSlop={8} testID="button-home-track">
            <Feather name={isAr ? 'arrow-left' : 'arrow-right'} size={19} color={colors.primary} />
          </Pressable>
        </View>
        <View style={styles.footer}><Txt weight="semibold" style={{ color: colors.mutedForeground, fontSize: 10, letterSpacing: 2 }}>VOLTURA CENTER · LIBYA</Txt></View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 110 },
  hero: { minHeight: 395, borderRadius: 30, overflow: 'hidden', justifyContent: 'flex-end', position: 'relative' },
  heroShade: { ...StyleSheet.absoluteFill, },
  heroContent: { padding: 22, gap: 13, alignItems: 'flex-start' },
  deliveryChip: { borderRadius: 16, paddingHorizontal: 11, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 6 },
  heroTitle: { fontSize: 38, lineHeight: 46, maxWidth: 290 },
  heroCopy: { opacity: 0.88, fontSize: 14, lineHeight: 22, maxWidth: 310 },
  heroButton: { minHeight: 46, borderRadius: 23, paddingHorizontal: 17, flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 1 },
  heroIndex: { position: 'absolute', right: 16, top: 16, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 7 },
  pressed: { opacity: 0.82 },
  section: { marginTop: 28 },
  loading: { height: 86, alignItems: 'center', justifyContent: 'center' },
  retry: { borderWidth: 1, borderRadius: 16, padding: 14, alignItems: 'center' },
  categoryList: { gap: 9, paddingRight: 3 },
  categoryCard: { minHeight: 100, width: 145, padding: 12, borderRadius: 20, borderWidth: 1, justifyContent: 'space-between', alignItems: 'flex-start' },
  categoryNumber: { width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  categoryName: { fontSize: 13, width: '100%' },
  productGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8 },
  promiseCard: { borderRadius: 23, padding: 17, marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  promiseIcon: { width: 42, height: 42, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  promiseText: { flex: 1, gap: 4 },
  footer: { alignItems: 'center', paddingTop: 28, paddingBottom: 12 },
});
