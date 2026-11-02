import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useGetProduct } from '@workspace/api-client-react';
import { BrandHeader, PrimaryButton, Screen, formatMoney, imageUri } from '@/components/shop-ui';
import { useColors } from '@/hooks/useColors';
import { useStore, Txt } from '@/lib/store';
import * as Haptics from 'expo-haptics';

export default function ProductDetailScreen() {
  const colors = useColors();
  const route = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { t, lang, isAr, add } = useStore();
  const query = useGetProduct(route.id);
  const [added, setAdded] = useState(false);

  if (query.isLoading) {
    return <Screen><BrandHeader /><View style={styles.state}><ActivityIndicator color={colors.foreground} /></View></Screen>;
  }
  if (query.isError || !query.data) {
    return (
      <Screen>
        <BrandHeader />
        <View style={styles.state}>
          <Feather name="alert-circle" size={24} color={colors.accent} />
          <Txt weight="bold" style={{ fontSize: 17 }}>{t('تعذر تحميل المنتج', 'Could not load product')}</Txt>
          <Pressable onPress={() => void query.refetch()} testID="button-retry-product"><Txt weight="semibold" style={{ color: colors.accent }}>{t('إعادة المحاولة', 'Try again')}</Txt></Pressable>
          <Pressable onPress={() => router.back()}><Txt style={{ color: colors.mutedForeground }}>{t('رجوع', 'Go back')}</Txt></Pressable>
        </View>
      </Screen>
    );
  }

  const product = query.data;
  const name = lang === 'ar' ? product.nameArabic : product.nameEnglish;
  const description = lang === 'ar' ? product.descriptionArabic : product.descriptionEnglish;
  const photo = imageUri(product.imageUrl);
  const addToCart = async () => {
    if (add(product) === 'added') {
      setAdded(true);
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  return (
    <Screen>
      <BrandHeader subtitle={t('تفاصيل المنتج', 'Product details')} />
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={[styles.imagePanel, { backgroundColor: colors.foreground }]}>
          <Image source={photo ? { uri: photo } : require('@/assets/images/headset.webp')} style={styles.productImage} contentFit="cover" transition={200} />
          <Pressable onPress={() => router.back()} accessibilityLabel={t('رجوع', 'Back')} testID="button-back-product" style={[styles.backButton, { backgroundColor: colors.card }]}>
            <Feather name={isAr ? 'arrow-right' : 'arrow-left'} size={18} color={colors.foreground} />
          </Pressable>
          {product.trending ? <View style={[styles.trendingBadge, { backgroundColor: colors.accent }]}><Feather name="trending-up" size={13} color={colors.accentForeground} /><Txt weight="bold" style={{ color: colors.accentForeground, fontSize: 10 }}>{t('رائج', 'TRENDING')}</Txt></View> : null}
        </View>
        <View style={[styles.details, { direction: isAr ? 'rtl' : 'ltr' }]}>
          <Txt weight="semibold" style={{ color: colors.mutedForeground, textTransform: 'uppercase', fontSize: 11, letterSpacing: 1 }}>{product.brandName ?? product.sku}</Txt>
          <Txt weight="bold" style={styles.name}>{name}</Txt>
          <Txt weight="bold" style={[styles.price, { color: colors.foreground }]}>{formatMoney(product.price, lang)}</Txt>
          <View style={[styles.stockLine, { direction: isAr ? 'rtl' : 'ltr' }]}>
            <View style={[styles.stockDot, { backgroundColor: product.stock > 0 ? colors.primary : colors.accent }]} />
            <Txt style={{ color: colors.mutedForeground, fontSize: 12 }}>{product.stock > 0 ? t(`متوفر · ${product.stock} في المخزون`, `In stock · ${product.stock} available`) : t('نفد من المخزون', 'Out of stock')}</Txt>
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Txt weight="bold" style={{ fontSize: 16 }}>{t('التفاصيل', 'Details')}</Txt>
          <Txt style={[styles.description, { color: colors.mutedForeground }]}>{description || t('لا توجد تفاصيل إضافية لهذا المنتج.', 'No additional details for this product.')}</Txt>
          {product.tags.length > 0 ? (
            <View style={styles.tags}>
              {product.tags.map((tag) => <View key={tag} style={[styles.tag, { backgroundColor: colors.muted }]}><Txt style={{ fontSize: 10 }}>{tag}</Txt></View>)}
            </View>
          ) : null}
          <PrimaryButton title={added ? t('أُضيف إلى السلة', 'Added to cart') : t('أضف إلى السلة', 'Add to cart')} onPress={() => void addToCart()} disabled={product.stock <= 0} icon={added ? 'check' : 'plus'} testID="button-product-add" />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 38, gap: 17 },
  imagePanel: { height: 345, borderRadius: 26, overflow: 'hidden', position: 'relative' },
  productImage: { width: '100%', height: '100%' },
  backButton: { position: 'absolute', top: 13, left: 13, width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  trendingBadge: { position: 'absolute', bottom: 14, left: 14, flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 15, paddingHorizontal: 10, paddingVertical: 7 },
  details: { gap: 12 },
  name: { fontSize: 24, lineHeight: 33 },
  price: { fontSize: 22, textAlign: 'left' },
  stockLine: { flexDirection: 'row', gap: 7, alignItems: 'center' },
  stockDot: { width: 8, height: 8, borderRadius: 4 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 3 },
  description: { fontSize: 14, lineHeight: 23 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  tag: { borderRadius: 14, paddingVertical: 6, paddingHorizontal: 10 },
  state: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 13, padding: 24 },
});
