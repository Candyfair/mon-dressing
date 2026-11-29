import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import type { WardrobeGarment } from '../../db/repositories/wardrobe';
import { Icon } from '../../ui/Icon';
import { LoopingCarousel } from '../../ui/LoopingCarousel';
import type { RadialAction, RadialRecommendation } from '../../ui/radialMenuContext';
import { radialAccessibilityActions, RadialMenuTarget } from '../../ui/RadialMenuTarget';
import { StatusIcon } from '../../ui/StatusIcon';
import { useTheme } from '../../ui/theme';
import { fontFamilies, opacity, size, spacing } from '../../ui/tokens';
import { OutfitPiece } from '../today/OutfitPiece';
import { statusesOf } from './wardrobeView';

const PIECE = size.garmentCarousel;
// S1 mockup: neighbours of 150 pt, their centres 197.5 pt from the current one.
const NEIGHBOUR_SCALE = size.garmentLayer / size.garmentCarousel;
const STEP = 197.5;
const NO_ACTIONS: readonly RadialAction[] = [];
const ignore = () => undefined;

interface ShelfCarouselProps {
  pieces: readonly WardrobeGarment[];
  index: number;
  onIndexChange: (index: number) => void;
  // The category pill's label, which names the region (« Hauts, pièce 12 sur 38 »).
  category: string;
  labelOf: (piece: WardrobeGarment) => string;
  menuFor: (
    id: string,
  ) => { actions: readonly RadialAction[]; recommendation?: RadialRecommendation } | null;
  onSelect: (id: string, actionId: string) => void;
}

/**
 * The Wardrobe's shelf carousel (design spec 05, S1): the current piece on a
 * common floor line, faded neighbours, no name; under it the statement piece
 * badge, the wears, the active statuses and the position. A long press opens
 * the statuses fan.
 */
export function ShelfCarousel({
  pieces,
  index,
  onIndexChange,
  category,
  labelOf,
  menuFor,
  onSelect,
}: ShelfCarouselProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // No fan while the pieces are still sliding.
  const [moving, setMoving] = useState(false);
  const piece = pieces[index];
  if (!piece) return null;
  const statuses = statusesOf(piece);
  const menu = menuFor(piece.id);
  const position = { index: index + 1, count: pieces.length };
  const look = (shown: WardrobeGarment) => {
    const { photoPath, location, statementPiece } = shown;
    return { photo: photoPath, label: labelOf(shown), location, statementPiece };
  };
  const details = [
    labelOf(piece),
    ...(piece.statementPiece ? [t('wardrobe.details.statementPiece')] : []),
    ...(piece.wearCount > 0 ? [t('wardrobe.details.worn', { count: piece.wearCount })] : []),
    ...statuses.map((status) => t(`statusFan.set.${status}`)),
  ].join(', ');

  const carousel = (
    <LoopingCarousel
      items={pieces}
      index={index}
      onIndexChange={onIndexChange}
      onMovingChange={setMoving}
      renderItem={(shown) => <OutfitPiece piece={look(shown)} frame={PIECE} badges={false} />}
      step={STEP}
      height={PIECE}
      neighbourOpacity={opacity.neighbourOpacity}
      neighbourScale={NEIGHBOUR_SCALE}
      onFloor
      accessibilityLabel={t('wardrobe.pieceLabel', { details })}
      extraActions={menu ? radialAccessibilityActions(menu.actions) : undefined}
      onExtraAction={(actionId) => onSelect(piece.id, actionId)}
    />
  );

  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={t('wardrobe.region', { category, ...position })}
      style={styles.shelf}
    >
      <RadialMenuTarget
        actions={menu?.actions ?? NO_ACTIONS}
        recommendation={menu?.recommendation}
        onSelect={menu ? (actionId) => onSelect(piece.id, actionId) : ignore}
        enabled={menu !== null && !moving}
        piece={
          <View style={styles.lifted}>
            <OutfitPiece piece={look(piece)} frame={PIECE} badges={false} />
          </View>
        }
      >
        {carousel}
      </RadialMenuTarget>
      <View style={styles.info}>
        {piece.statementPiece || piece.wearCount > 0 ? (
          <View style={styles.line}>
            {piece.statementPiece ? (
              <View style={[styles.statement, { backgroundColor: colors.secondaryTint }]}>
                <Text style={[styles.statementText, { color: colors.secondary }]}>
                  {t('wardrobe.statementPiece')}
                </Text>
              </View>
            ) : null}
            {piece.wearCount > 0 ? (
              <View style={styles.worn}>
                <Icon name="worn" size={WORN_ICON} color={colors.inkSecondary} />
                <Text style={[styles.wornText, { color: colors.inkSecondary }]}>
                  {t('wardrobe.worn', { count: piece.wearCount })}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}
        {statuses.length > 0 ? (
          <View
            accessibilityRole="list"
            accessibilityLabel={t('wardrobe.statuses')}
            style={styles.line}
          >
            {statuses.map((status) => (
              <StatusIcon
                key={status}
                status={status}
                size={size.sizeStatus}
                accessibilityLabel={t(`wardrobe.statusNames.${status}`)}
              />
            ))}
          </View>
        ) : null}
        <Text
          accessibilityLabel={t('wardrobe.positionLabel', position)}
          style={[styles.position, { color: colors.inkSecondary }]}
        >
          {t('wardrobe.position', position)}
        </Text>
      </View>
    </View>
  );
}

// S1 mockup.
const WORN_ICON = 18;
const INFO_GAP = 12;
const BADGE_HEIGHT = 24;
const POSITION_HEIGHT = 18;
// Badge line, statuses and position.
const INFO_HEIGHT = BADGE_HEIGHT + size.sizeStatus + POSITION_HEIGHT + 2 * INFO_GAP;

const styles = StyleSheet.create({
  shelf: { width: '100%' },
  lifted: { width: PIECE, height: PIECE },
  // Its full height kept whatever shows: the piece stays put when a status
  // comes or goes.
  info: { alignItems: 'center', gap: INFO_GAP, marginTop: spacing.space16, height: INFO_HEIGHT },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.space8,
  },
  statement: {
    height: BADGE_HEIGHT,
    paddingHorizontal: 10,
    borderRadius: 12,
    justifyContent: 'center',
  },
  statementText: { fontFamily: fontFamilies.text, fontSize: 12, fontWeight: '600' },
  worn: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  wornText: { fontFamily: fontFamilies.text, fontSize: 12.5 },
  position: {
    fontFamily: fontFamilies.text,
    fontSize: 13,
    lineHeight: POSITION_HEIGHT,
    fontVariant: ['tabular-nums'],
  },
});
