import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glass } from '../../ui/Glass';
import { Icon, type IconName } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import { useTheme } from '../../ui/theme';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import type { WardrobeLayout } from './useWardrobe';
import { type Category, CATEGORIES, type Filter, type Filters } from './wardrobeView';

// Sizes from the 05-dressing mockups.
const FILTER_HEIGHT = 32;
const FILTER_CHECK = 14;
// Filters shown by their icon alone: « Vélo » (Candice, 29/11).
const FILTER_ICON = 17;
const ICON_ONLY: Partial<Record<Filter, IconName>> = { bike: 'bike' };
const FILTER_SLOP = { top: 6, bottom: 6 };

interface WardrobeHeaderProps {
  category: Category;
  onCategory: (category: Category) => void;
  // Null: no filters nor layout toggle (an empty category, U1).
  filters: {
    shown: readonly Filter[];
    on: Filters;
    onToggle: (filter: Filter) => void;
  } | null;
  layout: { current: WardrobeLayout; onToggle: () => void } | null;
  onSettings: () => void;
}

/**
 * The Wardrobe's header (design spec 05): « Dressing » and the settings
 * button, as on Today, the category pills in the order one dresses, then the
 * filters and the grid button. Leaves room on the title line for a future
 * wardrobe selector.
 */
export function WardrobeHeader({
  category,
  onCategory,
  filters,
  layout,
  onSettings,
}: WardrobeHeaderProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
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
        <IconButton
          icon="settings"
          accessibilityLabel={t('wardrobe.settings')}
          onPress={onSettings}
        />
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
            // One line with the grid button (Candice, 30/11): it scrolls
            // rather than wraps when the text is large.
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              accessibilityLabel={t('wardrobe.filtersLabel')}
              style={styles.filtersScroll}
              contentContainerStyle={styles.filters}
            >
              {filters.shown.map((filter) => {
                const on = filters.on.has(filter);
                const label = t(`wardrobe.filters.${filter}`);
                const icon = ICON_ONLY[filter];
                return (
                  <Pressable
                    key={filter}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    accessibilityState={{ selected: on }}
                    onPress={() => filters.onToggle(filter)}
                    // 32 pt high: the touch reaches 44 pt.
                    hitSlop={FILTER_SLOP}
                    style={[
                      styles.filter,
                      icon !== undefined && styles.filterIcon,
                      { borderColor: colors.secondaryEdge },
                      on && { backgroundColor: colors.secondaryTint },
                    ]}
                  >
                    {icon !== undefined ? (
                      // No check mark: the tint alone shows it is on.
                      <Icon name={icon} size={FILTER_ICON} color={colors.secondary} />
                    ) : (
                      <>
                        {on ? (
                          <Icon name="check" size={FILTER_CHECK} color={colors.secondary} />
                        ) : null}
                        <Text
                          style={[
                            styles.filterText,
                            { color: colors.secondary },
                            on && styles.filterTextOn,
                          ]}
                        >
                          {label}
                        </Text>
                      </>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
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
  filtersScroll: { flex: 1 },
  // Room above and below for the filters' touch area.
  filters: { gap: spacing.space8, paddingVertical: 6, paddingRight: spacing.space8 },
  filter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: FILTER_HEIGHT,
    paddingHorizontal: 12,
    borderRadius: FILTER_HEIGHT / 2,
    borderWidth: 1,
  },
  // Round: as wide as high, the icon in the middle.
  filterIcon: { width: FILTER_HEIGHT, paddingHorizontal: 0, justifyContent: 'center' },
  filterText: { fontFamily: fontFamilies.text, fontSize: 12.5, fontWeight: '500' },
  filterTextOn: { fontWeight: '600' },
  layout: { marginLeft: 'auto' },
});
