import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { Icon, type IconName } from './Icon';
import type { RadialStatus } from './radialMenuContext';
import { useTheme } from './theme';

/** A status a piece can carry (design-system StatusIcon). */
export type StatusKind = 'favorite' | 'airing' | 'dirty' | 'drying' | 'onDryingRack' | 'toIron';

/** How a status is drawn: its icon, the theme colours it takes, a filled shape. */
export interface StatusLook {
  icon: IconName;
  tint: RadialStatus;
  filled: boolean;
}

export function statusLookOf(status: StatusKind): StatusLook {
  switch (status) {
    case 'favorite':
      return { icon: 'favorite', tint: 'Favori', filled: true };
    case 'airing':
      return { icon: 'airing', tint: 'Balcon', filled: false };
    case 'dirty':
      return { icon: 'washingMachine', tint: 'Sale', filled: false };
    case 'drying':
      return { icon: 'toDry', tint: 'Secher', filled: false };
    case 'onDryingRack':
      return { icon: 'dryingRack', tint: 'Etendoir', filled: false };
    case 'toIron':
      return { icon: 'ironSteam', tint: 'Repasser', filled: false };
    default: {
      const never: never = status;
      return never;
    }
  }
}

// The ring around a badge laid on a photo.
const RING = 2;

interface StatusIconProps {
  status: StatusKind;
  // Diameter of the disc: 44 under the carousel, 28 on a tile, 24 on a shelf.
  size: number;
  // Defaults to half the disc.
  glyph?: number;
  // An opaque `ground` disc and ring under the tint, for a badge laid on a
  // piece: the tint is translucent and a light piece shows through in dark.
  onPhoto?: boolean;
  // Named when it says something on its own (« Favori »); decorative otherwise.
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * A status of a piece: a tinted disc and the status's line icon in its colour
 * (design-system StatusIcon). The favourite heart is filled: the colour never
 * carries the state alone.
 */
export function StatusIcon({
  status,
  size,
  glyph = Math.round(size / 2),
  onPhoto = false,
  accessibilityLabel,
  style,
}: StatusIconProps) {
  const { colors } = useTheme();
  const look = statusLookOf(status);
  const ink = colors[`status${look.tint}`];
  const tint = (
    <View style={[styles.tint, { backgroundColor: colors[`status${look.tint}Bg`] }]}>
      <Icon name={look.icon} size={glyph} color={ink} filled={look.filled} />
    </View>
  );
  return (
    <View
      accessible={accessibilityLabel !== undefined}
      accessibilityRole={accessibilityLabel !== undefined ? 'image' : undefined}
      accessibilityLabel={accessibilityLabel}
      importantForAccessibility={accessibilityLabel !== undefined ? 'yes' : 'no-hide-descendants'}
      style={[
        styles.disc,
        { width: size, height: size, borderRadius: size / 2 },
        onPhoto && {
          backgroundColor: colors.ground,
          borderColor: colors.ground,
          borderWidth: RING,
        },
        style,
      ]}
    >
      {tint}
    </View>
  );
}

const styles = StyleSheet.create({
  disc: { overflow: 'hidden' },
  tint: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
