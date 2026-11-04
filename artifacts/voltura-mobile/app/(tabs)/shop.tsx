import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useListBrands, useListCategories, useListProducts } from '@workspace/api-client-react';
import { BrandHeader, CatalogFilters, ProductCard, Screen } from '@/components/shop-ui';
import { useColors } from '@/hooks/useColors';
import { useStore, Txt } from '@/lib/store';

type Sort = 'featured' | 'newest' | 'price-asc' | 'price-desc';

export default function ShopScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ category?: string }>();
  const router = useRouter();
  const { lang, isAr, t } = useStore();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(params.category ?? '');
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [sort, setSort] = useState<Sort>('featured');
  const categories = useListCategories();
  const brands = useListBrands();
  const parsedMinPrice = parsePrice(minPrice);
  const parsedMaxPrice = parsePrice(maxPrice);
  const priceRangeInvalid =
    (minPrice.trim() !== '' && parsedMinPrice === undefined) ||
    (maxPrice.trim() !== '' && parsedMaxPrice === undefined) ||
    (parsedMinPrice !== undefined && parsedMaxPrice !== undefined && parsedMinPrice > parsedMaxPrice);
  const hasPriceFilter = !priceRangeInvalid && (parsedMinPrice !== undefined || parsedMaxPrice !== undefined);
  const activeFilterCount = selectedBrands.length + (hasPriceFilter ? 1 : 0);
  const products = useListProducts(
    {
      q: search.trim() || undefined,
      categoryIds: selectedCategory ? [selectedCategory] : undefined,
      brandIds: selectedBrands.length ? selectedBrands : undefined,
      minPrice: priceRangeInvalid ? undefined : parsedMinPrice,
      maxPrice: priceRangeInvalid ? undefined : parsedMaxPrice,
      sort,
      limit: 100,
    },
    { query: { staleTime: 15_000 } },
  );

  useEffect(() => {
    setSelectedCategory(params.category ?? '');
  }, [params.category]);

  const sortOptions: { id: Sort; label: string }[] = [
    { id: 'featured', label: t('المميز', 'Featured') },
    { id: 'newest', label: t('الأحدث', 'Newest') },
    { id: 'price-asc', label: t('الأقل سعراً', 'Price low') },
    { id: 'price-desc', label: t('الأعلى سعراً', 'Price high') },
  ];

  return (
    <Screen>
      <BrandHeader subtitle={t('اكتشف تجهيزك القادم', 'Find your next upgrade')} />
      <View style={[styles.searchWrap, { borderColor: colors.border, backgroundColor: colors.card }]}>
        <Feather name="search" size={17} color={colors.mutedForeground} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('ابحث عن سماعة أو ماوس...', 'Search headsets, mice...')}
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="search"
          testID="input-product-search"
          style={[styles.searchInput, { color: colors.foreground, fontFamily: isAr ? 'IBMPlexSansArabic_400Regular' : 'ReadexPro_400Regular', textAlign: isAr ? 'right' : 'left', writingDirection: isAr ? 'rtl' : 'ltr' }]}
        />
        {search.length > 0 && <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityLabel={t('مسح البحث', 'Clear search')}><Feather name="x-circle" size={18} color={colors.mutedForeground} /></Pressable>}
      </View>
      <View style={styles.categoryOuter}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={[{ id: '', nameArabic: 'الكل', nameEnglish: 'All', slug: 'all', sortOrder: -1 }, ...(categories.data ?? [])]}
          keyExtractor={(item) => item.id || 'all'}
          contentContainerStyle={styles.categoryChips}
          renderItem={({ item }) => {
            const active = selectedCategory === item.id;
            return (
              <Pressable
                onPress={() => setSelectedCategory(item.id)}
                testID={`filter-category-${item.slug}`}
                style={[styles.categoryChip, { backgroundColor: active ? colors.foreground : colors.card, borderColor: active ? colors.foreground : colors.border }]}
              >
                <Txt weight="semibold" style={{ color: active ? colors.background : colors.foreground, fontSize: 12 }}>{lang === 'ar' ? item.nameArabic : item.nameEnglish}</Txt>
              </Pressable>
            );
          }}
        />
      </View>
      <CatalogFilters
        expanded={filtersExpanded}
        onToggleExpanded={() => setFiltersExpanded((expanded) => !expanded)}
        brands={brands.data ?? []}
        selectedBrandIds={selectedBrands}
        onToggleBrand={(brandId) => setSelectedBrands((current) => current.includes(brandId)
          ? current.filter((id) => id !== brandId)
          : [...current, brandId])}
        brandsLoading={brands.isLoading}
        brandsError={brands.isError}
        onRetryBrands={() => void brands.refetch()}
        minPrice={minPrice}
        maxPrice={maxPrice}
        onChangeMinPrice={setMinPrice}
        onChangeMaxPrice={setMaxPrice}
        priceRangeInvalid={priceRangeInvalid}
        activeFilterCount={activeFilterCount}
        onClear={() => {
          setSelectedBrands([]);
          setMinPrice('');
          setMaxPrice('');
        }}
      />
      <View style={[styles.toolbar, { direction: isAr ? 'rtl' : 'ltr' }]}>
        <Txt style={{ color: colors.mutedForeground, fontSize: 12 }}>
          {products.data ? t(`${products.data.total} منتج`, `${products.data.total} products`) : t('الكتالوج', 'Catalog')}
        </Txt>
        <View style={styles.sortWrap}>
          {sortOptions.map((option) => {
            const active = sort === option.id;
            return (
              <Pressable
                key={option.id}
                onPress={() => setSort(option.id)}
                testID={`sort-${option.id}`}
                style={[styles.sortChip, { backgroundColor: active ? colors.primary : colors.muted }]}
              >
                <Txt weight={active ? 'bold' : 'regular'} style={{ fontSize: 10 }}>{option.label}</Txt>
              </Pressable>
            );
          })}
        </View>
      </View>
      {products.isLoading ? (
        <View style={styles.loading}><ActivityIndicator color={colors.foreground} /></View>
      ) : products.isError ? (
        <Pressable onPress={() => void products.refetch()} style={styles.errorState} testID="button-retry-products">
          <Feather name="refresh-cw" size={19} color={colors.accent} />
          <Txt weight="semibold">{t('تعذر تحميل المنتجات. اضغط لإعادة المحاولة.', 'Could not load products. Tap to retry.')}</Txt>
        </Pressable>
      ) : (
        <FlatList
          key={isAr ? 'rtl' : 'ltr'}
          data={products.data?.items ?? []}
          numColumns={2}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <View style={styles.productCell}><ProductCard product={item} /></View>}
          contentContainerStyle={styles.productList}
          columnWrapperStyle={styles.productRow}
          refreshControl={<RefreshControl refreshing={products.isRefetching} onRefresh={() => void products.refetch()} tintColor={colors.foreground} />}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="search" size={25} color={colors.mutedForeground} />
              <Txt weight="bold" style={styles.emptyTitle}>{t('لا توجد نتائج', 'No products found')}</Txt>
              <Txt style={{ color: colors.mutedForeground, textAlign: 'center', fontSize: 13 }}>{t('جرّب كلمة بحث مختلفة أو اختر فئة أخرى.', 'Try another search or choose a different category.')}</Txt>
            </View>
          }
        />
      )}
    </Screen>
  );
}

function parsePrice(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

const styles = StyleSheet.create({
  searchWrap: { marginHorizontal: 16, marginTop: 13, height: 49, borderRadius: 16, borderWidth: 1, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 9 },
  searchInput: { flex: 1, fontSize: 13, paddingVertical: 0 },
  categoryOuter: { height: 55, marginTop: 10 },
  categoryChips: { alignItems: 'center', paddingHorizontal: 16, gap: 8 },
  categoryChip: { minHeight: 34, borderWidth: 1, borderRadius: 18, paddingHorizontal: 13, justifyContent: 'center' },
  toolbar: { paddingHorizontal: 17, paddingTop: 9, paddingBottom: 7, gap: 9, alignItems: 'center', justifyContent: 'space-between', flexDirection: 'row', flexWrap: 'wrap' },
  sortWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, justifyContent: 'flex-end', flex: 1 },
  sortChip: { minHeight: 28, borderRadius: 14, paddingHorizontal: 8, justifyContent: 'center' },
  productList: { paddingHorizontal: 12, paddingBottom: 110, flexGrow: 1 },
  productRow: { gap: 8, justifyContent: 'space-between' },
  productCell: { width: '49%' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorState: { padding: 28, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  empty: { flex: 1, minHeight: 240, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 17 },
});
