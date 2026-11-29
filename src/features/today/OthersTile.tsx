import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { RowSlot } from '../../domain/engine';
import { useTheme } from '../../ui/theme';
import { fontFamilies, radius, spacing } from '../../ui/tokens';

// The dashed frame takes the place of a piece, as the reference wardrobe's
// placeholder (OutfitPiece), with the type tiles' corners (Candice, 29/11/2026).
const FRAME = 0.7;

interface OthersTileProps {
  row: RowSlot;
  count: number;
  frame: number;
  // Alone in place of a row or a layer; in a carousel, the carousel's tap.
  onPress?: () => void;
}

/**
 * « Voir les 3 autres hauts » (SPEC §9.3): the pieces the usages left out,
 * at the end of a row's loop or in place of an empty row (validated by
 * Candice, 28/11/2026).
 */
export function OthersTile({ row, count, frame, onPress }: OthersTileProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const label = t(`today.others.tile.${row}`, { count });
  const tile = (
    <View
      style={[
        styles.tile,
        {
          width: frame * FRAME,
          height: frame * FRAME,
          backgroundColor: colors.slotFill,
          borderColor: colors.slotEdge,
        },
      ]}
    >
      <Text numberOfLines={3} style={[styles.label, { color: colors.inkAccent }]}>
        {label}
      </Text>
    </View>
  );
  return (
    <View style={[styles.frame, { width: frame, height: frame }]}>
      {onPress ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}>
          {tile}
        </Pressable>
      ) : (
        tile
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { alignItems: 'center', justifyContent: 'center' },
  tile: {
    borderWidth: 1.2,
    borderStyle: 'dashed',
    borderRadius: radius.radiusTypeTile,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.space10,
  },
  label: {
    fontFamily: fontFamilies.text,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
