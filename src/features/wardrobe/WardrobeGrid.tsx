import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Ref } from 'react';

import type { WardrobeGarment } from '../../db/repositories/wardrobe';
import type { FocusTarget } from '../../ui/accessibilityFocus';
import { Glass } from '../../ui/Glass';
import { motion } from '../../ui/motion';
import type { RadialMenuContent } from '../../ui/radialMenuContext';
import { RadialMenuTarget } from '../../ui/RadialMenuTarget';
import { StatusIcon } from '../../ui/StatusIcon';
import { useTheme } from '../../ui/theme';
import { radius, size, spacing } from '../../ui/tokens';
import { OutfitPiece } from '../today/OutfitPiece';
import { pieceLook, tileLabel } from './pieceLabels';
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
  menuFor: (piece: WardrobeGarment) => RadialMenuContent;
  onSelect: (piece: WardrobeGarment, actionId: string) => void;
  // A tap opens the piece's sheet.
  onOpen: (piece: WardrobeGarment) => void;
  // Each tile's accessible view, to give it the focus back.
  focusRef?: (piece: WardrobeGarment) => Ref<FocusTarget>;
  // Room under the last row, above the tab bar.
  bottomInset: number;
}

/**
 * The Wardrobe as a grid (design spec 05, T2): two glass tiles per row, the
 * piece without name or count, its statuses as mini badges in the top right
 * corner. A tap opens the piece's sheet, a long press the statuses fan.
 */
export function WardrobeGrid({
  pieces,
  labelOf,
  menuFor,
  onSelect,
  onOpen,
  focusRef,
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
        const menu = menuFor(piece);
        const label = labelOf(piece);
        return (
          <RadialMenuTarget
            key={piece.id}
            actions={menu.actions}
            recommendation={menu.recommendation}
            onSelect={(actionId) => onSelect(piece, actionId)}
            longPress={motion.radial.longPressBrowse}
            onPress={() => onOpen(piece)}
            ref={focusRef?.(piece)}
            accessibilityLabel={tileLabel(piece, label, t)}
          >
            <Glass
              kind="surface"
              style={[styles.tile, { width: tileWidth, borderColor: colors.glassEdge }]}
            >
              <View style={[styles.piece, { left: (tileWidth - PIECE) / 2 }]}>
                <OutfitPiece piece={pieceLook(piece, label)} frame={PIECE} badges={false} />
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
