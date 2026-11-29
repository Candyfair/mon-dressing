import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { WardrobeGarment } from '../../db/repositories/wardrobe';
import { Glass } from '../../ui/Glass';
import type { RadialAction, RadialRecommendation } from '../../ui/radialMenuContext';
import { RadialMenuTarget } from '../../ui/RadialMenuTarget';
import { StatusIcon } from '../../ui/StatusIcon';
import { useTheme } from '../../ui/theme';
import { radius, size, spacing } from '../../ui/tokens';
import { OutfitPiece } from '../today/OutfitPiece';
import { statusesOf } from './wardrobeView';

// T2 mockup: tiles 190 pt high, 12 pt apart, the piece 140 pt from 30 pt down.
const TILE_HEIGHT = 190;
const GAP = 12;
const PIECE = 140;
const PIECE_TOP = 30;
const MINI_INSET = 10;
const MINI_GAP = 4;
const MINI_GLYPH = 14;

interface WardrobeGridProps {
  pieces: readonly WardrobeGarment[];
  labelOf: (piece: WardrobeGarment) => string;
  menuFor: (
    id: string,
  ) => { actions: readonly RadialAction[]; recommendation?: RadialRecommendation } | null;
  onSelect: (id: string, actionId: string) => void;
  // Room under the last row, above the tab bar.
  bottomInset: number;
}

/**
 * The Wardrobe as a grid (design spec 05, T2): two glass tiles per row, the
 * piece without name or count, its statuses as mini badges in the top right
 * corner. A long press opens the statuses fan, as on the carousel.
 */
export function WardrobeGrid({
  pieces,
  labelOf,
  menuFor,
  onSelect,
  bottomInset,
}: WardrobeGridProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const tileWidth = (width - 2 * spacing.space16 - GAP) / 2;
  return (
    <ScrollView
      contentContainerStyle={[styles.grid, { paddingBottom: bottomInset + spacing.space16 }]}
    >
      {pieces.map((piece) => {
        const statuses = statusesOf(piece);
        const menu = menuFor(piece.id);
        const { photoPath, location, statementPiece } = piece;
        const label = [
          labelOf(piece),
          ...statuses.map((status) => t(`statusFan.set.${status}`)),
          ...(statementPiece ? [t('wardrobe.details.statementPiece')] : []),
        ].join(', ');
        return (
          <RadialMenuTarget
            key={piece.id}
            actions={menu?.actions ?? []}
            recommendation={menu?.recommendation}
            onSelect={(actionId) => onSelect(piece.id, actionId)}
            enabled={menu !== null}
            accessibilityLabel={label}
          >
            <Glass
              kind="surface"
              style={[styles.tile, { width: tileWidth, borderColor: colors.glassEdge }]}
            >
              <View style={[styles.piece, { left: (tileWidth - PIECE) / 2 }]}>
                <OutfitPiece
                  piece={{ photo: photoPath, label: labelOf(piece), location, statementPiece }}
                  frame={PIECE}
                  badges={false}
                />
              </View>
              {statuses.length > 0 ? (
                <View style={styles.statuses}>
                  {statuses.map((status) => (
                    <StatusIcon
                      key={status}
                      status={status}
                      size={size.sizeStatusMini}
                      glyph={MINI_GLYPH}
                    />
                  ))}
                </View>
              ) : null}
            </Glass>
          </RadialMenuTarget>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: GAP,
    paddingHorizontal: spacing.space16,
    paddingTop: spacing.space16,
  },
  tile: { height: TILE_HEIGHT, borderRadius: radius.radiusTile, borderWidth: 1 },
  piece: { position: 'absolute', top: PIECE_TOP },
  statuses: {
    position: 'absolute',
    top: MINI_INSET,
    right: MINI_INSET,
    flexDirection: 'row',
    gap: MINI_GAP,
  },
});
