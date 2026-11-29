import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassStage } from '../../ui/GlassStage';
import { tabBarBottom } from '../../ui/TabBar';
import { size } from '../../ui/tokens';
import { WeatherBackground } from '../../ui/WeatherBackground';
import { useDayWeather } from '../today/useDayWeather';
import { ShelfCarousel } from './ShelfCarousel';
import { useWardrobe } from './useWardrobe';
import { WardrobeEmpty } from './WardrobeEmpty';
import { WardrobeGrid } from './WardrobeGrid';
import { WardrobeHeader } from './WardrobeHeader';

/**
 * The Wardrobe tab (SPEC §9.5, design spec 05): browse the pieces by
 * category, narrowed by the filters, on the shelf carousel or as a grid. A
 * long press changes a piece's statuses.
 */
export function WardrobeScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const wardrobe = useWardrobe();
  const { weather } = useDayWeather();
  const { view, category } = wardrobe;
  // Nothing hides under the floating tab bar.
  const bottomInset = tabBarBottom(insets.bottom) + size.tabbarHeight;

  return (
    // Its own glass stage, as Today's: on Android a glass surface blurs only a
    // target that does not hold it, and the tab layout's holds the screens.
    <GlassStage behind={<WeatherBackground ambience={weather.ambience} />}>
      <WardrobeHeader
        category={category}
        onCategory={wardrobe.setCategory}
        filters={
          view.kind === 'empty' ? null : { on: wardrobe.filters, onToggle: wardrobe.toggleFilter }
        }
        layout={
          view.kind === 'empty'
            ? null
            : {
                current: wardrobe.layout,
                onToggle: () =>
                  wardrobe.setLayout(wardrobe.layout === 'carousel' ? 'grid' : 'carousel'),
              }
        }
        onAdd={() => router.push('/add')}
      />
      {view.kind === 'pieces' && wardrobe.layout === 'grid' ? (
        <WardrobeGrid
          pieces={view.pieces}
          labelOf={wardrobe.labelOf}
          menuFor={wardrobe.menuFor}
          onSelect={wardrobe.select}
          bottomInset={bottomInset}
        />
      ) : (
        <View style={[styles.body, { paddingBottom: bottomInset }]}>
          {view.kind === 'pieces' ? (
            <ShelfCarousel
              pieces={view.pieces}
              index={wardrobe.index}
              onIndexChange={wardrobe.setIndex}
              category={t(`wardrobe.categories.${category}`)}
              labelOf={wardrobe.labelOf}
              menuFor={wardrobe.menuFor}
              onSelect={wardrobe.select}
            />
          ) : (
            <WardrobeEmpty
              view={view}
              category={category}
              onAdd={() => router.push('/add')}
              onSeeAll={wardrobe.clearFilters}
              onSortLaundry={() => router.navigate('/laundry')}
            />
          )}
        </View>
      )}
    </GlassStage>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'center' },
});
