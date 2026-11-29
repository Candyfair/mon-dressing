import { Image } from 'expo-image';
import { useState } from 'react';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import { splitAlpha } from '../../ui/color';
import { Icon } from '../../ui/Icon';
import { useTheme } from '../../ui/theme';
import { size, spacing } from '../../ui/tokens';
import { photoUri } from '../add/photos/photoStore';
import type { TodayPiece } from './useToday';

// Contact shadow: a 12 pt ellipse, about 55 % of the frame wide, under the
// visible bottom of the piece (photos keep a margin under the garment).
const SHADOW_HEIGHT = 12;
const SHADOW_WIDTH = 0.55;
const SHADOW_TOP = 0.88;
// A one-piece fills its taller frame: the shadow sits right under it (AP4).
const TALL_SHADOW_TOP = 0.965;
const BADGE_ICON = 15;
// The statement piece badge borrows the favourite colours until it is designed.
// Placeholder tile of the reference wardrobe (development only).
const PLACEHOLDER = 0.7;

interface OutfitPieceProps {
  // Also the Wardrobe's pieces, which draw their statuses under the carousel.
  piece: Pick<TodayPiece, 'photo' | 'label' | 'location' | 'statementPiece'>;
  // Side of the invisible square frame (garment-* sizes, scaled).
  frame: number;
  // Taller than wide for a one-piece, which spans the top and the bottom.
  height?: number;
  // The piece starts at the top of its frame: a skirt's waist sits level with
  // a pair of trousers' (photos are cropped to the garment).
  alignTop?: boolean;
  // The evening sort hides the morning's badges, which read as a sort already
  // made (Candice, 21/11/2026); the choice is drawn above the outfit.
  sorting?: boolean;
  // Drawn by Today above every photo instead (`PieceBadges`).
  badges?: boolean;
}

/**
 * One piece of the outfit, without a frame, on its contact shadow
 * (design-system OutfitPiece). Decorative: the row or button holding it
 * carries the accessible name.
 */
export function OutfitPiece({
  piece,
  frame,
  height = frame,
  alignTop = false,
  sorting = false,
  badges = true,
}: OutfitPieceProps) {
  const { colors } = useTheme();
  // Height / width of the photo, known once it is loaded.
  const [photoRatio, setPhotoRatio] = useState<number | null>(null);
  const shadowWidth = frame * SHADOW_WIDTH;
  const shadow = splitAlpha(colors.contactShadow);
  // A short piece at the top of its frame keeps the shadow right under it.
  const visibleHeight = photoRatio === null ? height : Math.min(height, frame * photoRatio);
  const shadowTop =
    alignTop && visibleHeight < height
      ? visibleHeight - SHADOW_HEIGHT / 2
      : height * (height > frame ? TALL_SHADOW_TOP : SHADOW_TOP);
  return (
    <View style={{ width: frame, height }}>
      <Svg
        width={shadowWidth}
        height={SHADOW_HEIGHT}
        style={[
          styles.shadow,
          {
            left: (frame - shadowWidth) / 2,
            top: shadowTop,
          },
        ]}
      >
        <Defs>
          <RadialGradient id="contact" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={shadow.color} stopOpacity={shadow.opacity} />
            <Stop offset="0.7" stopColor={shadow.color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse
          cx={shadowWidth / 2}
          cy={SHADOW_HEIGHT / 2}
          rx={shadowWidth / 2}
          ry={SHADOW_HEIGHT / 2}
          fill="url(#contact)"
        />
      </Svg>
      {piece.photo === null ? (
        <View
          style={[
            styles.placeholder,
            {
              width: frame * PLACEHOLDER,
              height: frame * PLACEHOLDER,
              marginHorizontal: (frame * (1 - PLACEHOLDER)) / 2,
              marginVertical: (height - frame * PLACEHOLDER) / 2,
              backgroundColor: colors.tileFill,
              borderColor: colors.tileEdge,
            },
          ]}
        >
          <Text style={{ color: colors.ink }}>{piece.label}</Text>
        </View>
      ) : (
        <Image
          source={{ uri: photoUri(piece.photo) }}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          contentPosition={alignTop ? 'top center' : 'center'}
          // Kept decoded: the sort's flying copies show at once, without a flash.
          cachePolicy="memory"
          onLoad={({ source }) => setPhotoRatio(source.height / source.width)}
          accessible={false}
        />
      )}
      {!sorting && badges ? <PieceBadges piece={piece} style={styles.badges} /> : null}
    </View>
  );
}

/**
 * The morning badges of a piece, one under the other: where it rests (the
 * balcony, the drying rack) and the statement piece. Nothing without one.
 */
export function PieceBadges({
  piece,
  style,
}: {
  piece: Pick<TodayPiece, 'location' | 'statementPiece'>;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const badge =
    piece.location === 'airing'
      ? 'airing'
      : piece.location === 'onDryingRack'
        ? 'dryingRack'
        : null;
  if (badge === null && !piece.statementPiece) return null;
  return (
    <View style={[styles.column, style]} pointerEvents="none">
      {badge !== null ? (
        <View style={[styles.badge, { backgroundColor: colors.locationTint }]}>
          <Icon name={badge} size={BADGE_ICON} color={colors.locationInk} />
        </View>
      ) : null}
      {piece.statementPiece ? (
        <View style={[styles.badge, { backgroundColor: colors.statusFavoriBg }]}>
          <Icon name="statementPiece" size={BADGE_ICON} color={colors.statusFavori} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shadow: { position: 'absolute' },
  placeholder: {
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Against the right shoulder, one under the other.
  badges: { position: 'absolute', right: -1, top: spacing.space6 },
  column: { gap: spacing.space6 },
  badge: {
    width: size.sizeBadge,
    height: size.sizeBadge,
    borderRadius: size.sizeBadge / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
