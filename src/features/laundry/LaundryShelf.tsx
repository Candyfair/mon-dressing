import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';

import type { LaundryGarment } from '../../db/repositories/laundry';
import { splitAlpha } from '../../ui/color';
import { Icon, type IconName } from '../../ui/Icon';
import { type Theme, useTheme } from '../../ui/theme';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import { motion } from '../../ui/motion';
import { photoUri } from '../add/photos/photoStore';
import { ValidationBurst } from '../today/ValidationBurst';
import type { ShelfName } from './laundryShelves';

type Colors = Theme['colors'];
type StatusTint = 'Sale' | 'Secher' | 'Etendoir' | 'Repasser';

// Each shelf's StatusIcon (design-system StatusIcon).
const SHELF_LOOKS: Record<ShelfName, { icon: IconName; tint: StatusTint }> = {
  dirty: { icon: 'washingMachine', tint: 'Sale' },
  drying: { icon: 'toDry', tint: 'Secher' },
  onDryingRack: { icon: 'dryingRack', tint: 'Etendoir' },
  ironing: { icon: 'ironSteam', tint: 'Repasser' },
};

// Sizes from the Laundry mockups (design/mockups/06-linge).
const HEADER_ICON = 30;
const HEADER_GLYPH = 16;
const SUBTITLE_GLYPH = 13;
const PIECE = size.garmentShelf;
const MARK = 24;
const MARK_GLYPH = 13;
const ACTION_HEIGHT = 36;

function tintOf(colors: Colors, tint: StatusTint) {
  return { ink: colors[`status${tint}`], bg: colors[`status${tint}Bg`] };
}

export type ShelfAction =
  // A pill: outlined at rest, filled `select` with the count once pieces are
  // selected, the same on every shelf (Candice, 29/11/2026).
  | { kind: 'pill'; label: string }
  // « Déjà sec ? »: a link, on the selection or the whole shelf.
  | { kind: 'link'; label: string };

interface LaundryShelfProps {
  shelf: ShelfName;
  title: string;
  pieces: readonly LaundryGarment[];
  selected: ReadonlySet<string>;
  // Put away: they fade out in a burst of confetti.
  leaving: readonly string[];
  subtitle: { icon: IconName; text: string } | null;
  // Said in place of the pieces when the shelf is empty.
  emptyText: string;
  action: ShelfAction;
  // Null: no « Tout » pill (À sécher).
  all: { selected: boolean } | null;
  // The second status a piece carries on this shelf, as a badge.
  badgeOf: (piece: LaundryGarment) => ShelfName | null;
  labelOf: (piece: LaundryGarment) => string;
  onToggle: (id: string) => void;
  onToggleAll: () => void;
  onAction: () => void;
}

/**
 * One Laundry shelf (design-system LaundryShelf): its header and action, then
 * the pieces on one scrolling line. Tapping a piece selects it, the Laundry's
 * exception to « tap = see large ».
 */
export function LaundryShelf({
  shelf,
  title,
  pieces,
  selected,
  leaving,
  subtitle,
  emptyText,
  action,
  all,
  badgeOf,
  labelOf,
  onToggle,
  onToggleAll,
  onAction,
}: LaundryShelfProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const look = SHELF_LOOKS[shelf];
  const tint = tintOf(colors, look.tint);
  return (
    <View
      accessibilityRole="summary"
      accessibilityLabel={t('laundry.section', { title, count: pieces.length })}
      style={styles.shelf}
    >
      <View style={styles.header}>
        <View style={[styles.headerIcon, { backgroundColor: tint.bg }]}>
          <Icon name={look.icon} size={HEADER_GLYPH} color={tint.ink} />
        </View>
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
            {title}{' '}
            <Text style={[styles.count, { color: colors.inkSecondary }]}>{pieces.length}</Text>
          </Text>
          {subtitle !== null ? (
            <View style={styles.subtitle}>
              <Icon name={subtitle.icon} size={SUBTITLE_GLYPH} color={colors.inkSecondary} />
              <Text style={[styles.subtitleText, { color: colors.inkSecondary }]}>
                {subtitle.text}
              </Text>
            </View>
          ) : null}
        </View>
        {/* « Déjà sec ? » has nothing to dry on an empty shelf. */}
        {pieces.length > 0 || action.kind === 'pill' ? (
          <ActionButton action={action} count={selected.size} onPress={onAction} />
        ) : null}
      </View>
      {pieces.length === 0 ? (
        <Text style={[styles.empty, { color: colors.inkSecondary }]}>{emptyText}</Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {all !== null ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('laundry.selectAll')}
              accessibilityState={{ selected: all.selected }}
              onPress={onToggleAll}
              style={[
                styles.all,
                all.selected
                  ? {
                      borderStyle: 'solid',
                      borderColor: colors.select,
                      backgroundColor: colors.select,
                    }
                  : { borderColor: colors.outlineEdge },
              ]}
            >
              <Text
                style={[
                  styles.allText,
                  { color: all.selected ? colors.onSelect : colors.controlInk },
                ]}
              >
                {t('laundry.all')}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.allSpace} />
          )}
          {pieces.map((piece) => (
            <ShelfPiece
              key={piece.id}
              piece={piece}
              label={labelOf(piece)}
              checked={selected.has(piece.id)}
              leaving={leaving.includes(piece.id)}
              badge={badgeOf(piece)}
              onPress={() => onToggle(piece.id)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function ActionButton({
  action,
  count,
  onPress,
}: {
  action: ShelfAction;
  count: number;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (action.kind === 'link') {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={styles.link}>
        <Text style={[styles.linkText, { color: colors.controlInk }]}>{action.label}</Text>
      </Pressable>
    );
  }
  const active = count > 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !active }}
      disabled={!active}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        active
          ? { borderColor: colors.select, backgroundColor: colors.select }
          : { borderColor: colors.outlineEdge },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.pillText, { color: active ? colors.onSelect : colors.controlInk }]}>
        {active ? t('laundry.actions.withCount', { action: action.label, count }) : action.label}
      </Text>
    </Pressable>
  );
}

function ShelfPiece({
  piece,
  label,
  checked,
  leaving,
  badge,
  onPress,
}: {
  piece: LaundryGarment;
  label: string;
  checked: boolean;
  leaving: boolean;
  badge: ShelfName | null;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // 0 → 1 once put away: the piece fades while the confetti fly out.
  const fade = useSharedValue(1);
  const burst = useSharedValue(1);
  useEffect(() => {
    if (!leaving) return;
    fade.set(withTiming(0, { duration: motion.laundry.putAway.fade }));
    burst.set(0);
    burst.set(withTiming(1, { duration: motion.validation.burst.duration }));
  }, [leaving, fade, burst]);
  const fading = useAnimatedStyle(() => ({ opacity: fade.get() }));
  const badgeLook = badge !== null ? SHELF_LOOKS[badge] : null;
  const badgeTint = badgeLook !== null ? tintOf(colors, badgeLook.tint) : null;
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      disabled={leaving}
      onPress={onPress}
      style={styles.piece}
    >
      <Animated.View style={[styles.fading, fading]}>
        <Image
          source={{ uri: photoUri(piece.photoPath) }}
          style={styles.photo}
          contentFit="contain"
          accessible={false}
        />
        <ContactShadow color={colors.contactShadow} />
        {badge !== null && badgeLook !== null && badgeTint !== null ? (
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t(`laundry.shelves.${badge}`)}
            // The tint is translucent: an opaque ground disc and ring under it
            // keep the badge readable on a light piece in the dark theme.
            style={[styles.badge, { backgroundColor: colors.ground, borderColor: colors.ground }]}
          >
            <View style={[styles.badgeTint, { backgroundColor: badgeTint.bg }]}>
              <Icon name={badgeLook.icon} size={MARK_GLYPH} color={badgeTint.ink} />
            </View>
          </View>
        ) : null}
        {checked ? (
          <View
            style={[styles.check, { backgroundColor: colors.select, borderColor: colors.ground }]}
          >
            <Icon name="check" size={MARK_GLYPH} color={colors.onSelect} />
          </View>
        ) : null}
      </Animated.View>
      {leaving ? <ValidationBurst progress={burst} style={styles.burst} /> : null}
    </Pressable>
  );
}

const SHADOW_WIDTH = 64;
const SHADOW_HEIGHT = 9;

// The mockups' contact shadow: a soft radial ellipse under the piece.
function ContactShadow({ color }: { color: string }) {
  const shadow = splitAlpha(color);
  return (
    <Svg width={SHADOW_WIDTH} height={SHADOW_HEIGHT} style={styles.contactShadow}>
      <Defs>
        <RadialGradient id="laundry-shadow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={shadow.color} stopOpacity={shadow.opacity} />
          <Stop offset="0.7" stopColor={shadow.color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse
        cx={SHADOW_WIDTH / 2}
        cy={SHADOW_HEIGHT / 2}
        rx={SHADOW_WIDTH / 2}
        ry={SHADOW_HEIGHT / 2}
        fill="url(#laundry-shadow)"
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  shelf: { paddingVertical: spacing.space6 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.space16,
    minHeight: size.sizeTap,
  },
  headerIcon: {
    width: HEADER_ICON,
    height: HEADER_ICON,
    borderRadius: HEADER_ICON / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titles: { flex: 1, minWidth: 0 },
  title: { fontFamily: fontFamilies.display, fontWeight: '600', fontSize: 17 },
  count: {
    fontFamily: fontFamilies.text,
    fontWeight: '500',
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  subtitle: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  subtitleText: { fontFamily: fontFamilies.text, fontSize: 12.5 },
  pill: {
    minHeight: ACTION_HEIGHT,
    paddingHorizontal: 14,
    borderRadius: ACTION_HEIGHT / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 13.5,
    fontVariant: ['tabular-nums'],
  },
  pressed: { opacity: 0.8 },
  link: { minHeight: size.sizeTap, paddingHorizontal: 4, justifyContent: 'center' },
  linkText: {
    fontFamily: fontFamilies.text,
    fontWeight: '600',
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  row: { gap: spacing.space6, paddingLeft: 12, paddingRight: spacing.space16, marginTop: 6 },
  all: {
    alignSelf: 'center',
    marginTop: -8,
    width: size.sizeTap,
    height: size.sizeTap,
    borderRadius: size.sizeTap / 2,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  allText: { fontFamily: fontFamilies.text, fontWeight: '600', fontSize: 12 },
  allSpace: { width: size.sizeTap },
  // In place of the pieces, aligned with the shelf's title.
  empty: {
    fontFamily: fontFamilies.text,
    fontSize: 13.5,
    paddingLeft: spacing.space16 + HEADER_ICON + 10,
    paddingRight: spacing.space16,
    paddingTop: spacing.space6,
    paddingBottom: spacing.space16,
  },
  piece: { width: PIECE, alignItems: 'center' },
  fading: { alignItems: 'center' },
  // From the middle of the photo.
  burst: { position: 'absolute', left: PIECE / 2, top: PIECE / 2 },
  photo: { width: PIECE, height: PIECE },
  contactShadow: { marginTop: -6 },
  badge: {
    position: 'absolute',
    right: 4,
    top: 2,
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    borderWidth: 2,
    overflow: 'hidden',
  },
  badgeTint: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  check: {
    position: 'absolute',
    right: 6,
    bottom: 10,
    width: MARK,
    height: MARK,
    borderRadius: MARK / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
