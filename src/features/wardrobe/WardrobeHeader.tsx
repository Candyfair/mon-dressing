import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '../../ui/Glass';
import { Icon } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import type { WardrobeLayout } from './useWardrobe';
import { type Category, CATEGORIES, type Filter, FILTERS, type Filters } from './wardrobeView';

// Sizes from the 05-dressing mockups.
const ADD_ICON = 22;
const ADD_STROKE = 2.2;
const FILTER_HEIGHT = 32;
const FILTER_CHECK = 14;
const FILTER_SLOP = { top: 6, bottom: 6 };

interface WardrobeHeaderProps {
  category: Category;
  onCategory: (category: Category) => void;
  // Null: no filters nor layout toggle (an empty category, U1).
  filters: { on: Filters; onToggle: (filter: Filter) => void } | null;
  layout: { current: WardrobeLayout; onToggle: () => void } | null;
  onAdd: () => void;
}

/**
 * The Wardrobe's header (design spec 05): « Dressing » and the add button,
 * the category pills in the order one dresses, then the filters and the grid
 * button. Leaves room on the title line for a future wardrobe selector.
 */
export function WardrobeHeader({
  category,
  onCategory,
  filters,
  layout,
  onAdd,
}: WardrobeHeaderProps) {
  const { t } = useTranslation();
  const { colors, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { marginTop: insets.top + spacing.space6 }]}>
      <View style={styles.titleLine}>
        <Text
          accessibilityRole="header"
          // Development builds: the way to the development screens, until
          // they are removed.
          onLongPress={__DEV__ ? () => router.push('/dev') : undefined}
          style={[styles.title, { color: colors.ink }]}
        >
          {t('wardrobe.title')}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('wardrobe.add')}
          onPress={onAdd}
          style={[styles.add, { backgroundColor: colors.addAction, boxShadow: shadows.shadowAdd }]}
        >
          <Icon name="plus" size={ADD_ICON} color={colors.cream} strokeWidth={ADD_STROKE} />
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t('wardrobe.categoriesLabel')}
        contentContainerStyle={styles.pills}
      >
        {CATEGORIES.map((shown) => {
          const active = shown === category;
          const label = (
            <Text
              style={[
                styles.pillText,
                // On the cream pastille in both themes, as the tab bar's.
                { color: active ? colors.forestDeep : colors.controlInk },
                active && styles.pillTextActive,
              ]}
            >
              {t(`wardrobe.categories.${shown}`)}
            </Text>
          );
          return (
            <Pressable
              key={shown}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onCategory(shown)}
            >
              {active ? (
                <View
                  style={[
                    styles.pill,
                    { backgroundColor: colors.pastille, borderColor: colors.pastilleEdge },
                  ]}
                >
                  {label}
                </View>
              ) : (
                <Glass style={[styles.pill, { borderColor: colors.glassEdge }]}>{label}</Glass>
              )}
            </Pressable>
          );
        })}
      </ScrollView>
      {filters !== null || layout !== null ? (
        <View style={styles.filterLine}>
          {filters !== null ? (
            <View accessibilityLabel={t('wardrobe.filtersLabel')} style={styles.filters}>
              {FILTERS.map((filter) => {
                const on = filters.on.has(filter);
                return (
                  <Pressable
                    key={filter}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    onPress={() => filters.onToggle(filter)}
                    // 32 pt high: the touch reaches 44 pt.
                    hitSlop={FILTER_SLOP}
                    style={[
                      styles.filter,
                      { borderColor: colors.secondaryEdge },
                      on && { backgroundColor: colors.secondaryTint },
                    ]}
                  >
                    {on ? <Icon name="check" size={FILTER_CHECK} color={colors.secondary} /> : null}
                    <Text
                      style={[
                        styles.filterText,
                        { color: colors.secondary },
                        on && styles.filterTextOn,
                      ]}
                    >
                      {t(`wardrobe.filters.${filter}`)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : null}
          {layout !== null ? (
            <View style={styles.layout}>
              <IconButton
                icon={layout.current === 'carousel' ? 'grid' : 'carousel'}
                accessibilityLabel={
                  layout.current === 'carousel'
                    ? t('wardrobe.showGrid')
                    : t('wardrobe.showCarousel')
                }
                onPress={layout.onToggle}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.space10 },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space8,
    height: size.sizeTap,
    paddingHorizontal: spacing.space16,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 34,
    letterSpacing: -0.68,
  },
  add: {
    width: size.sizeTap,
    height: size.sizeTap,
    borderRadius: size.sizeTap / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pills: { gap: spacing.space8, paddingHorizontal: spacing.space16 },
  pill: {
    height: size.sizeChip,
    paddingHorizontal: spacing.space14,
    borderRadius: size.sizeChip / 2,
    borderWidth: 1,
    justifyContent: 'center',
  },
  pillText: { fontFamily: fontFamilies.text, fontSize: 13.5, fontWeight: '500' },
  pillTextActive: { fontWeight: '600' },
  filterLine: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: size.sizeTap,
    paddingHorizontal: spacing.space16,
  },
  filters: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: spacing.space8 },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: FILTER_HEIGHT,
    paddingHorizontal: 12,
    borderRadius: FILTER_HEIGHT / 2,
    borderWidth: 1,
  },
  filterText: { fontFamily: fontFamilies.text, fontSize: 12.5, fontWeight: '500' },
  filterTextOn: { fontWeight: '600' },
  layout: { marginLeft: 'auto' },
});
