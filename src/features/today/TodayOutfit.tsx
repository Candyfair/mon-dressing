import { type ComponentRef, type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Pressable,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';

import type { LayerSlot, RowSlot, Suggestion } from '../../domain/engine';
import type { SortChoices } from '../../domain/eveningSort';
import { loopIndex } from '../../ui/loopIndex';
import { LoopingCarousel } from '../../ui/LoopingCarousel';
import { motion } from '../../ui/motion';
import type { RadialAction, RadialRecommendation } from '../../ui/radialMenuContext';
import { radialAccessibilityActions, RadialMenuTarget } from '../../ui/RadialMenuTarget';
import { size, spacing } from '../../ui/tokens';
import { AddLayerButton } from './AddLayerButton';
import { EmptySlot } from './EmptySlot';
import { LaundrySlot } from './LaundrySlot';
import { LayerSheet } from './LayerSheet';
import { LockedOutline, OUTLINE_MARGIN, type OutlineBounds } from './LockedOutline';
import {
  chosenGarment,
  columnLayers,
  currentGarment,
  type LayerStatus,
  moveTo,
  nextLayer,
  onePieceShare,
  OTHERS_TILE,
  OUTFIT_ROWS,
  type OutfitChoice,
  type OutfitRow,
  type RowItem,
  rowItems,
  type RowStatuses,
  showRow,
  wearsOnePiece,
} from './outfitChoice';
import { OthersSheet } from './OthersSheet';
import { OthersTile } from './OthersTile';
import { OutfitPiece, PieceBadges } from './OutfitPiece';
import { pieceDescription } from './pieceDescription';
import { SortIcon } from './SortIcon';
import type { TodayPiece } from './useToday';

// The outfit zone of the mockups: 343 × 490 pt, under the header.
export const OUTFIT_WIDTH = 343;
export const OUTFIT_HEIGHT = 490;

// Frames placed as in the mockups (01-aujourdhui J2, J1). Neighbouring
// frames overlap where the photos keep an empty margin; each row's swipe
// area stops halfway through the overlap, so two rows never share a touch.
interface RowPlace {
  // Centred in its row (one column) or in the lane (two columns).
  frame: number;
  frameTop: number;
  // Swipe area, top and bottom.
  band: [number, number];
}

const ONE_COLUMN: Record<OutfitRow, RowPlace> = {
  top: { frame: size.garmentTop, frameTop: 21, band: [21, 205] },
  bottom: { frame: size.garmentBottom, frameTop: 189, band: [205, 366] },
  shoes: { frame: size.garmentShoes, frameTop: 342.5, band: [366, 458.5] },
};
const ADD_LAYER = { left: 18, top: 95 };

// Two columns of equal width (Candice, S6): layers on the left, the right
// column swipes in its lane. A layer has the size of the top and sits level
// with the top, then with the bottom.
const COLUMN = OUTFIT_WIDTH / 2;
const LANE = { left: COLUMN, width: COLUMN };
const TWO_COLUMN: Record<OutfitRow, RowPlace> = {
  top: { frame: COLUMN, frameTop: 20, band: [20, 185] },
  bottom: { frame: COLUMN, frameTop: 178.5, band: [185, 338] },
  shoes: { frame: size.garmentShoes, frameTop: 326.5, band: [338, 442.5] },
};
const LAYER = {
  left: 0,
  firstTop: TWO_COLUMN.top.frameTop,
  step: TWO_COLUMN.bottom.frameTop - TWO_COLUMN.top.frameTop,
};

// A one-piece replaces the top and the bottom: the top's width, 320 pt high
// for a 200 pt frame (AP4 mockup). In one column it starts level with the
// tops; in two columns it is centred on the two places (Candice, S6).
const ONE_PIECE_HEIGHT_RATIO = 1.6;

// Empty space between two pieces of a row while swiping (Candice, S6).
const PIECE_GAP = spacing.space16;

// The morning badges and the sort icons, against the piece's right shoulder.
// (OutfitPiece's `right: -1`: one point past the frame).
const BADGE_RIGHT = 1;
const BADGE_TOP = spacing.space6;

// Leaves the modal time to go before the focus returns to the touched layer.
const FOCUS_RETURN_DELAY = 150;
// A row's wrapper while its piece or tile has no fan.
const NO_ACTIONS: readonly RadialAction[] = [];
const ignore = () => {};

/** The evening sort: each piece opens the fan, and shows its choice. */
export interface OutfitSort {
  choices: SortChoices;
  menuFor: (garmentId: string) => {
    actions: readonly RadialAction[];
    recommendation?: RadialRecommendation;
  };
  onSelect: (garmentId: string, actionId: string) => void;
  // When a choice's icon appears, after the ones before it (ms).
  revealDelay?: (garmentId: string) => number;
}

interface TodayOutfitProps {
  suggestion: Suggestion;
  pieces: ReadonlyMap<string, TodayPiece>;
  choice: OutfitChoice;
  onChoiceChange: (update: (choice: OutfitChoice) => OutfitChoice) => void;
  // What each row shows: garments, a dashed silhouette or the laundry slot.
  rowStatus: RowStatuses;
  // What each layer of the left column shows (SPEC §9.3).
  layerStatus: Readonly<Record<LayerSlot, LayerStatus>>;
  // A piece chosen among the others (« Voir les N autres »).
  onChooseOther: (garmentId: string) => void;
  // Touching a silhouette, and the laundry slot's link.
  onAddPiece: (row: OutfitRow) => void;
  onCheckLaundry: () => void;
  // Validated outfit: nothing swipes, no layer to add or change.
  locked?: boolean;
  // Outfit zone scale: 1 on the 375 × 812 pt reference screen.
  scale: number;
  // Where the bottom line of the validation outline is, in the outfit
  // zone's points: the « Portée aujourd’hui » pill sits astride it.
  onOutlineBottom?: (bottom: number) => void;
  // During the evening sort: no outline and no layer to add.
  sort?: OutfitSort;
  // During the day: the statuses fan of a piece (SPEC §9.3); null: none.
  fan?: PieceFan;
  // Per row, the last time its piece flew to a tab: what the row shows next
  // fades in once the piece is on its way (Candice, 29/11/2026).
  arrivals?: Partial<Record<RowSlot, RowArrival>>;
}

/** A flight from a row: `key` tells flights apart, `at` is when it left (ms). */
export interface RowArrival {
  key: number;
  at: number;
}

/** A long-press fan on the outfit's pieces, outside the sort. */
export interface PieceFan {
  menuFor: (garmentId: string) => {
    actions: readonly RadialAction[];
    recommendation?: RadialRecommendation;
  } | null;
  // `from`: the outfit, or the layer sheet, whose scrim covers the tabs.
  onSelect: (garmentId: string, actionId: string, from: FanOrigin) => void;
}

export type FanOrigin = 'outfit' | 'sheet';

/** The outfit of the day: one column, or layers on the left and a lane. */
export function TodayOutfit({
  suggestion,
  pieces,
  choice,
  onChoiceChange,
  rowStatus,
  layerStatus,
  onChooseOther,
  onAddPiece,
  onCheckLaundry,
  locked = false,
  scale,
  onOutlineBottom,
  sort,
  fan,
  arrivals = {},
}: TodayOutfitProps) {
  const { t } = useTranslation();
  const [swiping, setSwiping] = useState(false);
  // Rows whose pieces are still moving: their fan waits for the piece to
  // settle, else it would open on the piece before. A new suggestion moves
  // the pieces itself, cutting a settle short: it starts again from rest.
  const [moving, setMoving] = useState<{
    suggestion: Suggestion;
    rows: Partial<Record<RowSlot, boolean>>;
  }>({ suggestion, rows: {} });
  const movingRows = moving.suggestion === suggestion ? moving.rows : {};
  const [openLayer, setOpenLayer] = useState<LayerSlot | null>(null);
  // The row whose other pieces are open in their sheet.
  const [othersOf, setOthersOf] = useState<RowSlot | null>(null);
  const layerButtons = useRef<Partial<Record<LayerSlot, ComponentRef<typeof View> | null>>>({});
  // The left column: layers shown, and those the weather asks for with
  // nothing to show (the others' tile, the laundry slot).
  const layers = columnLayers(layerStatus);
  const twoColumns = layers.length > 0;
  const places = twoColumns ? TWO_COLUMN : ONE_COLUMN;
  const underDress = wearsOnePiece(choice, suggestion, pieces);
  const layerToAdd = nextLayer(choice, suggestion);

  const currentPiece = (row: RowSlot) => {
    return pieces.get(currentGarment(choice, suggestion, row) ?? '');
  };
  // During the sort, only what the screen shows: « Haut : Chemise blanche,
  // au sale » (Candice, 21/11/2026).
  const named = (slot: string, piece: TodayPiece): string => {
    if (!sort) return t('today.piece', { slot, description: pieceDescription(piece, t) });
    const choice = sort.choices[piece.id];
    return t('today.piece', {
      slot,
      description: choice ? `${piece.label}, ${t(`today.sort.chosen.${choice}`)}` : piece.label,
    });
  };
  const othersLabel = (row: RowSlot) =>
    t(`today.others.tile.${row}`, { count: suggestion.others[row].length });
  const describe = (row: RowSlot, slot: string): string => {
    const piece = currentPiece(row);
    if (piece) return named(slot, piece);
    // On the others' tile.
    return choice.shown[row] ? t('today.piece', { slot, description: othersLabel(row) }) : slot;
  };
  // The fan's options, also offered to screen readers: the sort's in the
  // evening, else the statuses during the day.
  const menuSource: PieceFan | undefined = sort ?? fan;
  const pieceMenu = (piece: TodayPiece | undefined, from: FanOrigin = 'outfit') => {
    if (!menuSource || !piece) return null;
    const menu = menuSource.menuFor(piece.id);
    if (menu === null) return null;
    return {
      ...menu,
      accessibilityActions: radialAccessibilityActions(menu.actions),
      onSelect: (actionId: string) => menuSource.onSelect(piece.id, actionId, from),
    };
  };

  // A removed layer has no button left: the focus then stays where it falls.
  const closeLayerSheet = (layer: LayerSlot) => {
    setOpenLayer(null);
    setTimeout(() => {
      const button = layerButtons.current[layer];
      if (button) AccessibilityInfo.sendAccessibilityEvent(button, 'focus');
    }, FOCUS_RETURN_DELAY);
  };
  // A layer hidden by a new suggestion closes its sheet for good.
  if (openLayer !== null && !layers.includes(openLayer)) {
    setOpenLayer(null);
  }
  const sheetLayer = openLayer !== null && layerStatus[openLayer] === 'shown' ? openLayer : null;
  const sheetGarments = sheetLayer ? suggestion.rows[sheetLayer] : [];

  // The bottom stays mounted under a dress: it fades with the top row's swipe
  // and comes back the same way. The top row's position is only followed
  // once a swipe has started on this suggestion: after a new one (an undone
  // validation), the carousel moves its pieces after the render, and reading
  // the old position against the new row would flash the bottom.
  const topPosition = useSharedValue(choice.index.top);
  const [swipedSuggestion, setSwipedSuggestion] = useState(suggestion);
  const followsSwipe = swipedSuggestion === suggestion;
  const topOnePieces = choice.shown.top
    ? rowItems(suggestion, 'top').map(
        (item) => typeof item === 'string' && pieces.get(item)?.slot === 'onePiece',
      )
    : [];
  const bottomFade = useAnimatedStyle(() => ({
    opacity: followsSwipe ? 1 - onePieceShare(topPosition.get(), topOnePieces) : underDress ? 0 : 1,
  }));

  const rows = shownRows(choice, suggestion);
  const columnLeft = twoColumns ? LANE.left * scale : 0;
  const columnWidth = (twoColumns ? LANE.width : OUTFIT_WIDTH) * scale;
  // The add button waits for a top; it then takes the next layer's place.
  const hasTop = chosenGarment(choice, suggestion, pieces, 'top') !== null;
  const addLayerPlace = twoColumns
    ? {
        left: LAYER.left + (COLUMN - size.sizeTap) / 2,
        top: LAYER.firstTop + layers.length * LAYER.step + (COLUMN - size.sizeTap) / 2,
      }
    : ADD_LAYER;

  // The outline goes around the pieces as they stand when the outfit locks,
  // and keeps that place while it is erased.
  const boxes = pieceBoxes(rows, layers.length, places, twoColumns, underDress);
  const bounds = piecesBounds(boxes, scale);
  const [outlineBounds, setOutlineBounds] = useState(bounds);
  if (locked && !sameBounds(bounds, outlineBounds)) {
    setOutlineBounds(bounds);
  }
  const outlineBottom = outlineBounds.y + outlineBounds.height + OUTLINE_MARGIN;
  // Before the paint: a validated outfit opens with the pill already on it.
  useLayoutEffect(() => onOutlineBottom?.(outlineBottom), [onOutlineBottom, outlineBottom]);

  return (
    <View
      accessibilityLabel={t('today.outfit')}
      style={{ width: OUTFIT_WIDTH * scale, height: OUTFIT_HEIGHT * scale }}
    >
      {layers.map((row, position) => {
        const frame = COLUMN * scale;
        const columnPlace = [
          styles.absolute,
          styles.overPieces,
          { left: LAYER.left * scale, top: (LAYER.firstTop + position * LAYER.step) * scale },
        ];
        // A layer the weather asks for, with nothing to show (SPEC §9.3).
        if (layerStatus[row] === 'others') {
          return (
            <View key={row} style={columnPlace}>
              <Arrival arrival={arrivals[row]}>
                <OthersTile
                  row={row}
                  count={suggestion.others[row].length}
                  frame={frame}
                  onPress={locked ? undefined : () => setOthersOf(row)}
                />
              </Arrival>
            </View>
          );
        }
        if (layerStatus[row] === 'inLaundry') {
          return (
            <View key={row} style={[columnPlace, styles.laundry, { width: frame, height: frame }]}>
              <Arrival arrival={arrivals[row]}>
                <LaundrySlot row={row} width={frame} onCheckLaundry={onCheckLaundry} />
              </Arrival>
            </View>
          );
        }
        const piece = currentPiece(row);
        if (!piece) return null;
        const menu = pieceMenu(piece);
        const layer = (
          <Pressable
            ref={(button) => {
              layerButtons.current[row] = button;
            }}
            accessibilityRole={locked ? undefined : 'button'}
            accessibilityLabel={named(t('today.slots.layer', { number: position + 1 }), piece)}
            accessibilityActions={menu?.accessibilityActions}
            onAccessibilityAction={
              menu ? (event) => menu.onSelect(event.nativeEvent.actionName) : undefined
            }
            onPress={locked ? undefined : () => setOpenLayer(row)}
          >
            <Arrival arrival={arrivals[row]}>
              <OutfitPiece piece={piece} frame={frame} sorting={sort !== undefined} />
            </Arrival>
          </Pressable>
        );
        return menu ? (
          <RadialMenuTarget
            key={row}
            actions={menu.actions}
            recommendation={menu.recommendation}
            onSelect={menu.onSelect}
            style={columnPlace}
          >
            {layer}
          </RadialMenuTarget>
        ) : (
          <View key={row} style={columnPlace}>
            {layer}
          </View>
        );
      })}

      {rows.map((row) => {
        const place = places[row];
        const frame = place.frame * scale;
        const [bandTop] = place.band;
        // Under a one-piece, the top row also swipes over the bottom's area.
        const hiddenByDress = row === 'bottom' && underDress;
        const bandBottom = row === 'top' && underDress ? places.bottom.band[1] : place.band[1];
        const bandHeight = (bandBottom - bandTop) * scale;
        // The band centres its content: pieces are moved from there.
        const bandCentre = (bandTop + bandBottom) / 2;
        const frameCentre = place.frameTop + place.frame / 2;
        const onePieceCentre = twoColumns
          ? (places.top.frameTop + places.bottom.frameTop + places.bottom.frame) / 2
          : place.frameTop + (place.frame * ONE_PIECE_HEIGHT_RATIO) / 2;
        const renderPiece = (item: RowItem) => {
          if (item === OTHERS_TILE) {
            return (
              <View style={{ transform: [{ translateY: (frameCentre - bandCentre) * scale }] }}>
                <OthersTile row={row} count={suggestion.others[row].length} frame={frame} />
              </View>
            );
          }
          const id = item;
          const piece = pieces.get(id);
          if (!piece) return null;
          const onePiece = piece.slot === 'onePiece';
          const height = (onePiece ? ONE_PIECE_HEIGHT_RATIO : 1) * frame;
          const centre = onePiece ? onePieceCentre : frameCentre;
          return (
            <View style={{ transform: [{ translateY: (centre - bandCentre) * scale }] }}>
              <OutfitPiece
                piece={piece}
                frame={frame}
                height={height}
                alignTop={row === 'bottom' || (onePiece && !twoColumns)}
                sorting={sort !== undefined}
                // At rest, the current piece's badges are drawn above every
                // photo; they move with it while it swipes.
                badges={movingRows[row] === true || id !== currentGarment(choice, suggestion, row)}
              />
            </View>
          );
        };
        const menu = pieceMenu(currentPiece(row));
        const onTile = currentGarment(choice, suggestion, row) === null;
        const carousel = (
          <LoopingCarousel
            items={rowItems(suggestion, row)}
            index={choice.index[row]}
            // The others' tile opens their sheet; a piece opens nothing.
            onPress={onTile && !locked ? () => setOthersOf(row) : undefined}
            onIndexChange={(index) => onChoiceChange((current) => moveTo(current, row, index))}
            renderItem={renderPiece}
            step={(place.frame + PIECE_GAP) * scale}
            position={row === 'top' ? topPosition : undefined}
            height={bandHeight}
            edgeFade={twoColumns}
            locked={locked}
            onMovingChange={(value) =>
              setMoving((current) => ({
                suggestion,
                rows: { ...(current.suggestion === suggestion ? current.rows : {}), [row]: value },
              }))
            }
            onSwipeActiveChange={(active) => {
              setSwiping(active);
              if (active && row === 'top') setSwipedSuggestion(suggestion);
            }}
            accessibilityLabel={describe(row, t(`today.slots.${row}`))}
            extraActions={menu?.accessibilityActions}
            onExtraAction={menu?.onSelect}
          />
        );
        return (
          <Animated.View
            key={row}
            entering={FadeIn.duration(motion.carousel.crossFade.duration)}
            exiting={FadeOut.duration(motion.carousel.crossFade.duration)}
            style={[
              styles.absolute,
              { left: columnLeft, top: bandTop * scale, width: columnWidth },
              (row === 'bottom' || (row === 'top' && underDress)) && styles.overShoes,
            ]}
          >
            <Animated.View
              style={row === 'bottom' ? bottomFade : undefined}
              pointerEvents={hiddenByDress ? 'none' : 'auto'}
              accessibilityElementsHidden={hiddenByDress}
              importantForAccessibility={hiddenByDress ? 'no-hide-descendants' : 'auto'}
            >
              {/* Wrapped whenever a fan exists, even on a piece or the tile
                  without one: swapping the wrapper would remount the carousel. */}
              <Arrival arrival={arrivals[row]}>
                {menuSource === undefined ? (
                  carousel
                ) : (
                  <RadialMenuTarget
                    actions={menu?.actions ?? NO_ACTIONS}
                    recommendation={menu?.recommendation}
                    onSelect={menu?.onSelect ?? ignore}
                    enabled={menu !== null && movingRows[row] !== true}
                    piece={
                      <View style={[styles.lifted, { width: columnWidth, height: bandHeight }]}>
                        {renderPiece(currentGarment(choice, suggestion, row) ?? '')}
                      </View>
                    }
                  >
                    {carousel}
                  </RadialMenuTarget>
                )}
              </Arrival>
            </Animated.View>
          </Animated.View>
        );
      })}

      {OUTFIT_ROWS.map((row) => {
        const status = rowStatus[row];
        const place = places[row];
        const frame = place.frame * scale;
        switch (status) {
          case 'filled':
          case 'notProposed':
            return null;
          case 'others':
            return (
              <View
                key={row}
                style={[
                  styles.absolute,
                  { left: columnLeft + (columnWidth - frame) / 2, top: place.frameTop * scale },
                  row === 'bottom' && styles.overShoes,
                ]}
              >
                <OthersTile
                  row={row}
                  count={suggestion.others[row].length}
                  frame={frame}
                  onPress={locked ? undefined : () => setOthersOf(row)}
                />
              </View>
            );
          case 'neverAdded':
          case 'empty':
            return (
              <View
                key={row}
                style={[
                  styles.absolute,
                  {
                    left: columnLeft + (columnWidth - frame) / 2,
                    top: place.frameTop * scale,
                  },
                  row === 'bottom' && styles.overShoes,
                ]}
              >
                <EmptySlot
                  row={row}
                  frame={frame}
                  worn={sort !== undefined}
                  onPress={() => onAddPiece(row)}
                />
              </View>
            );
          case 'inLaundry': {
            // Centred in the row's swipe area, which stops where the next row's
            // starts: on two lines in the narrow lane, it stays clear of the shoes.
            const [bandTop, bandBottom] = place.band;
            return (
              <View
                key={row}
                style={[
                  styles.absolute,
                  styles.laundry,
                  {
                    left: columnLeft,
                    top: bandTop * scale,
                    width: columnWidth,
                    height: (bandBottom - bandTop) * scale,
                  },
                ]}
              >
                <LaundrySlot row={row} width={columnWidth} onCheckLaundry={onCheckLaundry} />
              </View>
            );
          }
          default: {
            const unknown: never = status;
            throw new Error(`Unknown row status ${String(unknown)}`);
          }
        }
      })}

      {layerToAdd !== null && hasTop && !locked && !sort ? (
        <View
          style={[
            styles.absolute,
            styles.overPieces,
            {
              left: addLayerPlace.left * scale,
              top: addLayerPlace.top * scale,
              opacity: swiping ? 0 : 1,
            },
          ]}
        >
          <AddLayerButton
            layer={layerToAdd}
            onPress={() =>
              // Nothing for the day: the layer's other pieces, to choose from.
              suggestion.rows[layerToAdd].length > 0
                ? onChoiceChange((current) => showRow(current, layerToAdd, true))
                : setOthersOf(layerToAdd)
            }
          />
        </View>
      ) : null}

      {/* The morning badges of the pieces at rest, above every photo: a long
          pair of trousers would hide the shoes' (Candice, 28/11/2026). */}
      {sort
        ? null
        : boxes.map((box) => {
            if (typeof box.key === 'number' || movingRows[box.key] === true) return null;
            const piece = currentPiece(box.key);
            if (!piece) return null;
            return (
              <Arrival
                key={`${box.key}-${piece.id}`}
                arrival={arrivals[box.key]}
                style={[
                  styles.absolute,
                  styles.abovePhotos,
                  {
                    left: box.right * scale + BADGE_RIGHT - size.sizeBadge,
                    top: box.top * scale + BADGE_TOP,
                  },
                ]}
              >
                <PieceBadges piece={piece} />
              </Arrival>
            );
          })}

      {/* The sort's choices, above every photo: a long pair of trousers would
          hide the shoes' (Candice, 21/11/2026). Hidden while a row swipes. */}
      {sort
        ? boxes.map((box) => {
            const piece =
              typeof box.key === 'number'
                ? currentPiece(layers[box.key] ?? 'midLayer')
                : currentPiece(box.key);
            const choice = piece ? sort.choices[piece.id] : undefined;
            if (!piece || choice === undefined) return null;
            return (
              <View
                key={`${piece.id}-${choice}`}
                pointerEvents="none"
                style={[
                  styles.absolute,
                  styles.abovePhotos,
                  {
                    left: box.right * scale + BADGE_RIGHT - size.sizeBadge,
                    top: box.top * scale + BADGE_TOP,
                    opacity: swiping ? 0 : 1,
                  },
                ]}
              >
                <SortIcon choice={choice} delay={sort.revealDelay?.(piece.id)} />
              </View>
            );
          })
        : null}

      <LockedOutline bounds={locked ? bounds : outlineBounds} visible={locked && !sort} />

      {othersOf !== null && !locked ? (
        <OthersSheet
          row={othersOf}
          others={suggestion.others[othersOf]}
          pieces={pieces}
          onChoose={(id) => {
            setOthersOf(null);
            onChooseOther(id);
          }}
          onClose={() => setOthersOf(null)}
        />
      ) : null}

      {sheetLayer && sheetGarments.length > 0 ? (
        <LayerSheet
          layerNumber={layers.indexOf(sheetLayer) + 1}
          garments={sheetGarments}
          others={suggestion.others[sheetLayer]}
          othersLabel={othersLabel(sheetLayer)}
          onChooseOther={(id) => {
            closeLayerSheet(sheetLayer);
            onChooseOther(id);
          }}
          layer={sheetLayer}
          pieces={pieces}
          index={loopIndex(choice.index[sheetLayer], sheetGarments.length)}
          onIndexChange={(index) => onChoiceChange((current) => moveTo(current, sheetLayer, index))}
          onRemove={() => {
            onChoiceChange((current) => showRow(current, sheetLayer, false));
            closeLayerSheet(sheetLayer);
          }}
          onClose={() => closeLayerSheet(sheetLayer)}
          menu={pieceMenu(currentPiece(sheetLayer), 'sheet')}
        />
      ) : null}
    </View>
  );
}

/** A piece shown, where it stands in the outfit zone (scaled points). */
export interface PlacedPiece {
  piece: TodayPiece;
  row: RowSlot;
  left: number;
  top: number;
  // The frame's width; a one-piece is taller than wide.
  width: number;
  height: number;
  // Drawn from the top of its frame, as in its row.
  alignTop: boolean;
}

/**
 * The pieces of an outfit as the zone shows them, from the top: the top, the
 * layers, the bottom, the shoes. The evening sort's pieces fly from there.
 */
export function placedPieces(
  suggestion: Suggestion,
  pieces: ReadonlyMap<string, TodayPiece>,
  choice: OutfitChoice,
  layerStatus: Readonly<Record<LayerSlot, LayerStatus>>,
  scale: number,
): PlacedPiece[] {
  const layers = columnLayers(layerStatus);
  const twoColumns = layers.length > 0;
  const underDress = wearsOnePiece(choice, suggestion, pieces);
  const rows = shownRows(choice, suggestion);
  const boxes = pieceBoxes(
    rows,
    layers.length,
    twoColumns ? TWO_COLUMN : ONE_COLUMN,
    twoColumns,
    underDress,
  );
  const order = (key: PieceBox['key']) =>
    typeof key === 'number' ? 1 + key / 10 : { top: 0, bottom: 2, shoes: 3 }[key];
  return [...boxes]
    .sort((a, b) => order(a.key) - order(b.key))
    .flatMap((box) => {
      const row = typeof box.key === 'number' ? layers[box.key] : box.key;
      const piece = row ? pieces.get(currentGarment(choice, suggestion, row) ?? '') : undefined;
      if (!row || !piece) return [];
      const onePiece = piece.slot === 'onePiece';
      return [
        {
          piece,
          row,
          left: box.left * scale,
          top: box.top * scale,
          width: (box.right - box.left) * scale,
          height: (box.bottom - box.top) * scale,
          alignTop: box.key === 'bottom' || (onePiece && !twoColumns),
        },
      ];
    });
}

/**
 * What a row shows, faded in after its piece flew to a tab: a new `arrival`
 * remounts it with the fade. Mounted later (a swipe, another look of the
 * row), it shows as is.
 */
function Arrival({
  arrival,
  style,
  children,
}: {
  arrival: RowArrival | undefined;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  return (
    <ArrivalFade key={arrival?.key ?? 0} arrival={arrival} style={style}>
      {children}
    </ArrivalFade>
  );
}

function ArrivalFade({
  arrival,
  style,
  children,
}: {
  arrival: RowArrival | undefined;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { delay, duration } = motion.dayFlight.next;
  // Read once, at mount: only a mount during the flight fades in, after
  // what is left of the delay; null: shown as is.
  const [wait] = useState(() => {
    if (arrival === undefined) return null;
    const left = delay - (Date.now() - arrival.at);
    return left > 0 ? left : null;
  });
  return (
    <Animated.View
      style={style}
      entering={wait === null ? undefined : FadeIn.delay(wait).duration(duration)}
      pointerEvents="box-none"
    >
      {children}
    </Animated.View>
  );
}

/** The rows drawn as carousels: shown, with a piece or the others' tile. */
function shownRows(choice: OutfitChoice, suggestion: Suggestion): OutfitRow[] {
  return OUTFIT_ROWS.filter((row) => choice.shown[row] && rowItems(suggestion, row).length > 0);
}

interface PieceBox {
  // The row, or the layer's place in the left column.
  key: OutfitRow | number;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The frame of each piece shown, in the outfit zone's unscaled points. */
function pieceBoxes(
  rows: readonly OutfitRow[],
  layerCount: number,
  places: Record<OutfitRow, RowPlace>,
  twoColumns: boolean,
  underDress: boolean,
): PieceBox[] {
  const boxes: PieceBox[] = rows
    .filter((row) => !(row === 'bottom' && underDress))
    .map((row) => {
      const place = places[row];
      const left =
        (twoColumns ? LANE.left : 0) + ((twoColumns ? LANE.width : OUTFIT_WIDTH) - place.frame) / 2;
      if (row === 'top' && underDress) {
        const height = place.frame * ONE_PIECE_HEIGHT_RATIO;
        const top = twoColumns
          ? (places.top.frameTop + places.bottom.frameTop + places.bottom.frame) / 2 - height / 2
          : place.frameTop;
        return { key: row, left, top, right: left + place.frame, bottom: top + height };
      }
      return {
        key: row,
        left,
        top: place.frameTop,
        right: left + place.frame,
        bottom: place.frameTop + place.frame,
      };
    });
  for (let position = 0; position < layerCount; position++) {
    const top = LAYER.firstTop + position * LAYER.step;
    boxes.push({
      key: position,
      left: LAYER.left,
      top,
      right: LAYER.left + COLUMN,
      bottom: top + COLUMN,
    });
  }
  return boxes;
}

/** The box of the pieces shown, in the outfit zone's points. */
function piecesBounds(boxes: readonly PieceBox[], scale: number): OutlineBounds {
  if (boxes.length === 0) {
    return { x: 0, y: 0, width: OUTFIT_WIDTH * scale, height: OUTFIT_HEIGHT * scale };
  }
  const left = Math.min(...boxes.map((box) => box.left));
  const top = Math.min(...boxes.map((box) => box.top));
  const right = Math.max(...boxes.map((box) => box.right));
  const bottom = Math.max(...boxes.map((box) => box.bottom));
  return {
    x: left * scale,
    y: top * scale,
    width: (right - left) * scale,
    height: (bottom - top) * scale,
  };
}

function sameBounds(a: OutlineBounds, b: OutlineBounds): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

const styles = StyleSheet.create({
  absolute: { position: 'absolute' },
  laundry: { justifyContent: 'center' },
  // Trousers and dresses run down over the shoes, not under them.
  overShoes: { zIndex: 1 },
  // The piece lifted above the radial menu's scrim, as in its row.
  lifted: { alignItems: 'center', justifyContent: 'center' },
  // Layers and the add button: the right column's pieces slide under them,
  // and a dress's swipe area leaves the button touchable.
  overPieces: { zIndex: 2 },
  // The sort icons and the morning badges, above every photo.
  abovePhotos: { zIndex: 3 },
});
