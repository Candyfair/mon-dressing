import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlassStage } from '../../ui/GlassStage';
import { Icon } from '../../ui/Icon';
import { Popup } from '../../ui/Popup';
import { tabBarBottom } from '../../ui/TabBar';
import { useTheme } from '../../ui/theme';
import { size, spacing } from '../../ui/tokens';
import { WeatherBackground } from '../../ui/WeatherBackground';
import { OutfitPiece } from '../today/OutfitPiece';
import { useDayWeather } from '../today/useDayWeather';
import { GarmentSheet } from './GarmentSheet';
import { deletePrompt, sheetLook } from './pieceLabels';
import { ShelfCarousel } from './ShelfCarousel';
import { usePieceSheet } from './usePieceSheet';
import { useWardrobe } from './useWardrobe';
import { WardrobeEmpty } from './WardrobeEmpty';
import { WardrobeGrid } from './WardrobeGrid';
import { WardrobeHeader } from './WardrobeHeader';

// The add button: its right edge as Today's confirm button's; its plus as the
// 05-dressing mockups'.
const ADD_RIGHT = spacing.space40;
const ADD_ICON = 22;
const ADD_STROKE = 2.2;

/**
 * The Wardrobe tab (SPEC §9.5, design spec 05): browse the pieces by
 * category, narrowed by the filters, on the shelf carousel or as a grid. A
 * tap opens a piece's sheet (design spec 08), a long press changes its
 * statuses.
 */
export function WardrobeScreen() {
  const { t } = useTranslation();
  const { colors, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const wardrobe = useWardrobe();
  const { weather } = useDayWeather();
  const { view, category } = wardrobe;
  const shown = view.kind === 'pieces' ? view.pieces : [];
  const pieceSheet = usePieceSheet(wardrobe.reload, shown);
  const current = shown[wardrobe.index];
  // Nothing hides under the floating tab bar, nor under the add button.
  const bottomInset = tabBarBottom(insets.bottom) + size.tabbarHeight;
  const addBottom = bottomInset + spacing.space16;
  const piecesInset = view.kind === 'pieces' ? addBottom + size.sizeCta : bottomInset;

  return (
    // Its own glass stage, as Today's: on Android a glass surface blurs only a
    // target that does not hold it, and the tab layout's holds the screens.
    <GlassStage behind={<WeatherBackground ambience={weather.ambience} />}>
      <WardrobeHeader
        category={category}
        onCategory={wardrobe.setCategory}
        filters={
          view.kind === 'empty'
            ? null
            : {
                shown: wardrobe.shownFilters,
                on: wardrobe.filters,
                onToggle: wardrobe.toggleFilter,
              }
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
        // The settings come in S9, as Today's.
        onSettings={() => undefined}
      />
      {view.kind === 'pieces' && wardrobe.layout === 'grid' ? (
        <WardrobeGrid
          pieces={view.pieces}
          labelOf={wardrobe.labelOf}
          menuFor={wardrobe.menuFor}
          onSelect={wardrobe.select}
          onOpen={pieceSheet.open}
          focusRef={pieceSheet.focusRef}
          bottomInset={piecesInset}
        />
      ) : (
        <View style={[styles.body, { paddingBottom: piecesInset }]}>
          {view.kind === 'pieces' ? (
            <ShelfCarousel
              pieces={view.pieces}
              index={wardrobe.index}
              onIndexChange={wardrobe.setIndex}
              category={t(`wardrobe.categories.${category}`)}
              labelOf={wardrobe.labelOf}
              menuFor={wardrobe.menuFor}
              onSelect={wardrobe.select}
              onOpen={pieceSheet.open}
              focusRef={current ? pieceSheet.focusRef(current) : undefined}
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
      {/* Bottom right, where Today's « Valider » sits (Candice, 29/11). Not on
          an empty category: it has its own add button (Candice, 30/11). */}
      {view.kind !== 'empty' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('wardrobe.add')}
          onPress={() => router.push('/add')}
          style={[
            styles.add,
            {
              bottom: addBottom,
              backgroundColor: colors.addAction,
              boxShadow: shadows.shadowAdd,
            },
          ]}
        >
          <Icon name="plus" size={ADD_ICON} color={colors.cream} strokeWidth={ADD_STROKE} />
        </Pressable>
      ) : null}
      {pieceSheet.openId ? (
        <GarmentSheet
          key={pieceSheet.openId}
          garmentId={pieceSheet.openId}
          wardrobeId={wardrobe.wardrobeId}
          settings={wardrobe.settings}
          onChange={wardrobe.reload}
          onClose={pieceSheet.close}
          onDelete={pieceSheet.askDelete}
        />
      ) : null}
      {pieceSheet.deleting ? (
        <Popup
          {...deletePrompt(pieceSheet.deleting.subtype, t)}
          illustration={
            <OutfitPiece
              piece={sheetLook(pieceSheet.deleting, t(`subtypes.${pieceSheet.deleting.subtype}`))}
              frame={size.garmentPopup}
              badges={false}
            />
          }
          cancelLabel={t('wardrobe.delete.keep')}
          confirmLabel={t('wardrobe.delete.confirm')}
          onCancel={pieceSheet.keep}
          onConfirm={pieceSheet.confirmDelete}
        />
      ) : null}
    </GlassStage>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'center' },
  add: {
    position: 'absolute',
    right: ADD_RIGHT,
    width: size.sizeCta,
    height: size.sizeCta,
    borderRadius: size.sizeCta / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
