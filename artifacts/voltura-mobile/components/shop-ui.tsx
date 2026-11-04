import { useState } from 'react';
import { Image } from 'expo-image';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Pressable,
  Platform,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { Brand, Product } from '@workspace/api-client-react';
import { useColors } from '@/hooks/useColors';
import { useStore, type Language, Txt } from '@/lib/store';

export const API_ORIGIN = process.env.EXPO_PUBLIC_DOMAIN
  ? `https://${process.env.EXPO_PUBLIC_DOMAIN}`
  : '';

export function formatMoney(value: number, lang: Language) {
  return `${value.toLocaleString('en-US')} ${lang === 'ar' ? 'د.ل' : 'LYD'}`;
}

export function imageUri(url: string | null | undefined) {
  if (!url) return null;
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith('/objects/')) return `${API_ORIGIN}/api/storage${url}`;
  if (url.startsWith('/')) return `${API_ORIGIN}${url}`;
  return url;
}

export function Screen({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 67 : insets.top }, style]}>
      {children}
    </View>
  );
}

export function BrandHeader({ subtitle }: { subtitle?: string }) {
  const colors = useColors();
  const { t, toggleLanguage, count, isAr } = useStore();
  const router = useRouter();
  return (
    <View style={[styles.brandHeader, { borderBottomColor: colors.border, direction: isAr ? 'rtl' : 'ltr' }]}>
      <View>
        <Txt weight="bold" style={styles.wordmark}>VOLTURA</Txt>
        <Txt style={[styles.wordmarkSub, { color: colors.mutedForeground }]}>CENTER</Txt>
        {subtitle ? <Txt style={[styles.headerSubtitle, { color: colors.mutedForeground }]}>{subtitle}</Txt> : null}
      </View>
      <View style={styles.headerActions}>
        <Pressable
          onPress={toggleLanguage}
          accessibilityRole="button"
          accessibilityLabel={t('التبديل إلى الإنجليزية', 'Switch to Arabic')}
          testID="button-toggle-language"
          style={({ pressed }) => [styles.languageButton, { borderColor: colors.border }, pressed && styles.pressed]}
        >
          <Txt weight="semibold" style={styles.languageText}>{t('EN', 'ع')}</Txt>
        </Pressable>
        <Pressable
          onPress={() => router.push('/(tabs)/cart')}
          accessibilityRole="button"
          accessibilityLabel={t(`السلة، ${count} منتجات`, `Cart, ${count} items`)}
          testID="button-header-cart"
          style={({ pressed }) => [styles.headerIcon, pressed && styles.pressed]}
        >
          <Feather name="shopping-bag" size={20} color={colors.foreground} />
          {count > 0 && <View style={[styles.cartDot, { backgroundColor: colors.primary }]}><Txt weight="bold" style={styles.cartDotText}>{count > 9 ? '9+' : count}</Txt></View>}
        </Pressable>
      </View>
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const colors = useColors();
  const { isAr } = useStore();
  return (
    <View style={[styles.sectionTitle, { direction: isAr ? 'rtl' : 'ltr' }]}>
      <Txt weight="bold" style={styles.sectionText}>{title}</Txt>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={8} testID="button-section-action">
          <Txt weight="semibold" style={{ color: colors.mutedForeground, fontSize: 13 }}>{action}</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

export function CatalogFilters({
  expanded,
  onToggleExpanded,
  brands,
  selectedBrandIds,
  onToggleBrand,
  brandsLoading,
  brandsError,
  onRetryBrands,
  minPrice,
  maxPrice,
  onChangeMinPrice,
  onChangeMaxPrice,
  priceRangeInvalid,
  activeFilterCount,
  onClear,
}: {
  expanded: boolean;
  onToggleExpanded: () => void;
  brands: Brand[];
  selectedBrandIds: string[];
  onToggleBrand: (brandId: string) => void;
  brandsLoading: boolean;
  brandsError: boolean;
  onRetryBrands: () => void;
  minPrice: string;
  maxPrice: string;
  onChangeMinPrice: (value: string) => void;
  onChangeMaxPrice: (value: string) => void;
  priceRangeInvalid: boolean;
  activeFilterCount: number;
  onClear: () => void;
}) {
  const colors = useColors();
  const { isAr, t } = useStore();

  return (
    <View style={styles.catalogFilters}>
      <View style={[styles.filtersHeader, { direction: isAr ? 'rtl' : 'ltr' }]}>
        <Pressable
          onPress={onToggleExpanded}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          testID="button-toggle-catalog-filters"
          style={[styles.filtersToggle, { borderColor: colors.border, backgroundColor: colors.card }]}
        >
          <Feather name="sliders" size={15} color={colors.foreground} />
          <Txt weight="semibold" style={{ color: colors.foreground, fontSize: 12 }}>
            {activeFilterCount
              ? t(`الفلاتر (${activeFilterCount})`, `Filters (${activeFilterCount})`)
              : t('الفلاتر', 'Filters')}
          </Txt>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={15} color={colors.mutedForeground} />
        </Pressable>
        {activeFilterCount > 0 && (
          <Pressable onPress={onClear} testID="button-clear-catalog-filters" hitSlop={8}>
            <Txt weight="semibold" style={{ color: colors.primary, fontSize: 12 }}>{t('مسح الكل', 'Clear all')}</Txt>
          </Pressable>
        )}
      </View>
      {expanded && (
        <View style={[styles.filterPanel, { borderColor: colors.border, backgroundColor: colors.card }]}>
          <View style={styles.filterSection}>
            <Txt weight="semibold" style={[styles.filterLabel, { color: colors.foreground, textAlign: isAr ? 'right' : 'left' }]}>
              {t('العلامات التجارية', 'Brands')}
            </Txt>
            {brandsLoading ? (
              <ActivityIndicator size="small" color={colors.primary} style={styles.brandsLoading} />
            ) : brandsError ? (
              <Pressable onPress={onRetryBrands} testID="button-retry-brands" style={styles.brandLoadError}>
                <Txt style={{ color: colors.destructive, fontSize: 12 }}>
                  {t('تعذر تحميل العلامات. اضغط لإعادة المحاولة.', 'Could not load brands. Tap to retry.')}
                </Txt>
              </Pressable>
            ) : brands.length ? (
              <View style={[styles.brandChips, { direction: isAr ? 'rtl' : 'ltr' }]}>
                {brands.map((brand) => {
                  const selected = selectedBrandIds.includes(brand.id);
                  return (
                    <Pressable
                      key={brand.id}
                      onPress={() => onToggleBrand(brand.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      testID={`filter-brand-${brand.slug}`}
                      style={[
                        styles.brandChip,
                        {
                          backgroundColor: selected ? colors.primary : colors.background,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Txt weight={selected ? 'bold' : 'regular'} style={{ color: selected ? colors.primaryForeground : colors.foreground, fontSize: 11 }}>
                        {brand.name}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Txt style={{ color: colors.mutedForeground, fontSize: 12 }}>
                {t('لا توجد علامات تجارية متاحة.', 'No brands available.')}
              </Txt>
            )}
          </View>
          <View style={styles.filterSection}>
            <Txt weight="semibold" style={[styles.filterLabel, { color: colors.foreground, textAlign: isAr ? 'right' : 'left' }]}>
              {t('نطاق السعر', 'Price range')}
            </Txt>
            <View style={[styles.priceInputs, { direction: isAr ? 'rtl' : 'ltr' }]}>
              <PriceInput
                label={t('من', 'Min')}
                value={minPrice}
                onChangeText={onChangeMinPrice}
                testID="input-filter-min-price"
                placeholder={t('بدون حد أدنى', 'No minimum')}
              />
              <PriceInput
                label={t('إلى', 'Max')}
                value={maxPrice}
                onChangeText={onChangeMaxPrice}
                testID="input-filter-max-price"
                placeholder={t('بدون حد أقصى', 'No maximum')}
              />
            </View>
            {priceRangeInvalid && (
              <Txt testID="text-invalid-price-range" style={{ color: colors.destructive, fontSize: 11, textAlign: isAr ? 'right' : 'left' }}>
                {t('أدخل أسعاراً صحيحة، ويجب ألا يتجاوز الحد الأدنى الحد الأقصى.', 'Enter valid prices; the minimum must not exceed the maximum.')}
              </Txt>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

function PriceInput({
  label,
  testID,
  ...props
}: {
  label: string;
  testID: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}) {
  const colors = useColors();
  const { isAr } = useStore();

  return (
    <View style={styles.priceField}>
      <Txt style={[styles.priceFieldLabel, { color: colors.mutedForeground, textAlign: isAr ? 'right' : 'left' }]}>{label}</Txt>
      <TextInput
        {...props}
        testID={testID}
        accessibilityLabel={label}
        keyboardType="decimal-pad"
        returnKeyType="done"
        placeholderTextColor={colors.mutedForeground}
        style={[
          styles.priceInput,
          {
            backgroundColor: colors.background,
            borderColor: colors.border,
            color: colors.foreground,
            fontFamily: isAr ? 'IBMPlexSansArabic_400Regular' : 'ReadexPro_400Regular',
          },
        ]}
      />
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  disabled = false,
  busy = false,
  testID,
  icon,
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
  icon?: keyof typeof Feather.glyphMap;
}) {
  const colors = useColors();
  const { isAr } = useStore();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      testID={testID}
      style={({ pressed }) => [
        styles.primaryButton,
        { backgroundColor: colors.primary, direction: isAr ? 'rtl' : 'ltr' },
        (disabled || busy) && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {busy ? <ActivityIndicator color={colors.primaryForeground} /> : icon ? <Feather name={icon} size={18} color={colors.primaryForeground} /> : null}
      <Txt weight="bold" style={{ color: colors.primaryForeground, fontSize: 14 }}>{title}</Txt>
    </Pressable>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const colors = useColors();
  const { lang, isAr, t, add } = useStore();
  const router = useRouter();
  const [feedback, setFeedback] = useState<'added' | 'limit' | null>(null);
  const photo = imageUri(product.imageUrl);
  const out = product.stock <= 0;
  const onAdd = async () => {
    const result = add(product);
    if (result === 'added') {
      setFeedback('added');
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      setFeedback('limit');
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setTimeout(() => setFeedback(null), 1100);
  };
  return (
    <View style={[styles.productCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable
        onPress={() => router.push(`/product/${product.id}`)}
        accessibilityRole="button"
        accessibilityLabel={lang === 'ar' ? product.nameArabic : product.nameEnglish}
        testID={`product-${product.id}`}
      >
        <View style={[styles.productImageWrap, { backgroundColor: colors.foreground }]}>
          <Image
            source={photo ? { uri: photo } : require('@/assets/images/headset.webp')}
            style={styles.productImage}
            contentFit="cover"
            transition={180}
          />
          {product.trending && (
            <View style={[styles.trendBadge, { backgroundColor: colors.accent }]}>
              <Feather name="trending-up" size={11} color={colors.accentForeground} />
              <Txt weight="bold" style={{ color: colors.accentForeground, fontSize: 10 }}>{t('رائج', 'TRENDING')}</Txt>
            </View>
          )}
          {out && <View style={[styles.soldBadge, { backgroundColor: colors.background }]}><Txt weight="bold" style={{ fontSize: 10 }}>{t('نفد', 'SOLD OUT')}</Txt></View>}
        </View>
      </Pressable>
      <View style={[styles.productInfo, { direction: isAr ? 'rtl' : 'ltr' }]}>
        <Txt style={[styles.brandName, { color: colors.mutedForeground }]} numberOfLines={1}>{product.brandName ?? product.sku}</Txt>
        <Pressable onPress={() => router.push(`/product/${product.id}`)} testID={`link-product-${product.id}`}>
          <Txt weight="semibold" numberOfLines={2} style={styles.productName}>{lang === 'ar' ? product.nameArabic : product.nameEnglish}</Txt>
        </Pressable>
        <View style={[styles.productFoot, { direction: isAr ? 'rtl' : 'ltr' }]}>
          <Txt weight="bold" style={styles.productPrice} numberOfLines={1}>{formatMoney(product.price, lang)}</Txt>
          <Pressable
            onPress={() => void onAdd()}
            disabled={out}
            accessibilityRole="button"
            accessibilityLabel={t('أضف إلى السلة', 'Add to cart')}
            testID={`button-add-${product.id}`}
            style={({ pressed }) => [styles.addButton, { backgroundColor: colors.primary }, out && styles.disabled, pressed && styles.pressed]}
          >
            <Feather name={feedback === 'added' ? 'check' : 'plus'} size={18} color={colors.primaryForeground} />
          </Pressable>
        </View>
        {feedback === 'limit' && <Txt style={{ color: colors.accent, fontSize: 10 }}>{t('وصلت للكمية المتاحة', 'Stock limit reached')}</Txt>}
        {!out && product.stock <= 5 && <Txt style={{ color: colors.mutedForeground, fontSize: 10 }}>{t(`باقي ${product.stock}`, `${product.stock} left`)}</Txt>}
      </View>
    </View>
  );
}

export function Field({
  label,
  error,
  style,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const colors = useColors();
  const { isAr } = useStore();
  return (
    <View style={styles.field}>
      <Txt weight="semibold" style={styles.fieldLabel}>{label}</Txt>
      <TextInput
        {...props}
        placeholderTextColor={colors.mutedForeground}
        textAlign={props.keyboardType === 'phone-pad' ? 'left' : isAr ? 'right' : 'left'}
        style={[
          styles.input,
          {
            backgroundColor: colors.card,
            borderColor: error ? colors.destructive : colors.border,
            color: colors.foreground,
            direction: isAr ? 'rtl' : 'ltr',
            fontFamily: isAr ? 'IBMPlexSansArabic_400Regular' : 'ReadexPro_400Regular',
          },
          style,
        ]}
      />
      {error ? <Txt style={{ color: colors.destructive, fontSize: 12 }}>{error}</Txt> : null}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: keyof typeof Feather.glyphMap;
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View style={styles.emptyState}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.muted }]}><Feather name={icon} size={25} color={colors.foreground} /></View>
      <Txt weight="bold" style={styles.emptyTitle}>{title}</Txt>
      <Txt style={[styles.emptyMessage, { color: colors.mutedForeground }]}>{message}</Txt>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  brandHeader: { minHeight: 66, paddingHorizontal: 20, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  wordmark: { fontSize: 17, lineHeight: 19, letterSpacing: 0.7 },
  wordmarkSub: { fontSize: 8, letterSpacing: 3.2, lineHeight: 12 },
  headerSubtitle: { fontSize: 11, marginTop: 3 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  languageButton: { height: 34, minWidth: 42, borderWidth: 1, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  languageText: { fontSize: 12 },
  headerIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  cartDot: { position: 'absolute', top: 0, right: 0, minWidth: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 2 },
  cartDotText: { fontSize: 9, lineHeight: 12, textAlign: 'center' },
  sectionTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionText: { fontSize: 19 },
  catalogFilters: { paddingHorizontal: 16, marginTop: 1 },
  filtersHeader: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  filtersToggle: { minHeight: 32, borderWidth: 1, borderRadius: 16, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 7 },
  filterPanel: { borderWidth: 1, borderRadius: 16, padding: 12, marginTop: 6, gap: 13 },
  filterSection: { gap: 8 },
  filterLabel: { fontSize: 12 },
  brandsLoading: { alignSelf: 'flex-start', paddingVertical: 5 },
  brandLoadError: { alignSelf: 'flex-start', paddingVertical: 4 },
  brandChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  brandChip: { minHeight: 32, borderWidth: 1, borderRadius: 16, paddingHorizontal: 11, justifyContent: 'center' },
  priceInputs: { flexDirection: 'row', gap: 10 },
  priceField: { flex: 1, gap: 5 },
  priceFieldLabel: { fontSize: 11 },
  priceInput: { minHeight: 40, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, fontSize: 12, textAlign: 'left', writingDirection: 'ltr' },
  primaryButton: { minHeight: 50, borderRadius: 25, paddingHorizontal: 20, gap: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  pressed: { opacity: 0.78, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.45 },
  productCard: { flex: 1, borderWidth: 1, borderRadius: 22, overflow: 'hidden', marginBottom: 12 },
  productImageWrap: { aspectRatio: 1, position: 'relative', overflow: 'hidden' },
  productImage: { width: '100%', height: '100%' },
  trendBadge: { position: 'absolute', top: 9, left: 9, borderRadius: 14, paddingHorizontal: 9, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 4 },
  soldBadge: { position: 'absolute', right: 9, top: 9, borderRadius: 14, paddingHorizontal: 9, paddingVertical: 5 },
  productInfo: { padding: 11, gap: 5 },
  brandName: { fontSize: 10, letterSpacing: 0.6, textTransform: 'uppercase' },
  productName: { fontSize: 13, lineHeight: 19, minHeight: 38 },
  productFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 5, marginTop: 5 },
  productPrice: { fontSize: 12, flexShrink: 1 },
  addButton: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 7 },
  fieldLabel: { fontSize: 13 },
  input: { minHeight: 48, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 14 },
  emptyState: { minHeight: 250, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 10 },
  emptyIcon: { width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center', marginBottom: 5 },
  emptyTitle: { fontSize: 18, textAlign: 'center' },
  emptyMessage: { fontSize: 13, lineHeight: 20, textAlign: 'center' },
});
