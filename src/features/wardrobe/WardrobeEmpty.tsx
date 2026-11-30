import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';
import { StatusIcon } from '../../ui/StatusIcon';
import { useTheme } from '../../ui/theme';
import { fontFamilies, spacing } from '../../ui/tokens';
import { SILHOUETTES } from '../shared/silhouettes';
import { joinList } from '../shared/joinList';
import type { Category, WardrobeView } from './wardrobeView';

// U1 and U2 mockups.
const SILHOUETTE = 168;
const AWAY_ICON = 64;
const AWAY_GLYPH = 30;
const AWAY_GAP = 36;
const PILL_HEIGHT = 52;
const PILL_ICON = 20;

function silhouetteOf(category: Category): string {
  switch (category) {
    case 'tops':
    case 'midLayers':
    case 'outerLayers':
      return SILHOUETTES.top.path;
    case 'bottoms':
      return SILHOUETTES.bottom.path;
    case 'dresses':
      return SILHOUETTES.dress.path;
    case 'shoes':
      return SILHOUETTES.shoes.path;
    default: {
      const never: never = category;
      return never;
    }
  }
}

interface WardrobeEmptyProps {
  view: Exclude<WardrobeView, { kind: 'pieces' }>;
  category: Category;
  onAdd: () => void;
  onSeeAll: () => void;
  onSortLaundry: () => void;
}

/**
 * Why a category shows nothing (design-system EmptyState): no piece yet
 * (U1), every piece away in the laundry with « Disponibles » on (U2), or
 * nothing for the other filters. Calm, never blaming.
 */
export function WardrobeEmpty({
  view,
  category,
  onAdd,
  onSeeAll,
  onSortLaundry,
}: WardrobeEmptyProps) {
  const { t } = useTranslation();
  const { colors, shadows } = useTheme();
  // The filled green is kept for adding pieces: lifting the filters is an
  // outline button (Candice, 30/11).
  const seeAll = (
    <View style={styles.seeAll}>
      <Button variant="outline" label={t(`wardrobe.empty.${category}.seeAll`)} onPress={onSeeAll} />
    </View>
  );
  const title = (text: string) => (
    <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
      {text}
    </Text>
  );

  switch (view.kind) {
    case 'empty':
      return (
        <View style={styles.state}>
          <Svg
            width={SILHOUETTE}
            height={SILHOUETTE}
            viewBox="0 0 100 100"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Path
              d={silhouetteOf(category)}
              fill={colors.slotFill}
              stroke={colors.slotEdge}
              strokeWidth={1.2}
              strokeDasharray="3.5 3"
              strokeLinejoin="round"
            />
          </Svg>
          <View style={styles.silhouetteGap} />
          {title(t(`wardrobe.empty.${category}.title`))}
          <Text style={[styles.text, { color: colors.inkSecondary }]}>
            {t('wardrobe.emptyHint')}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onAdd}
            style={[
              styles.pill,
              { backgroundColor: colors.addAction, boxShadow: shadows.shadowAdd },
            ]}
          >
            <Icon name="plus" size={PILL_ICON} color={colors.cream} strokeWidth={2.2} />
            <Text style={[styles.pillText, { color: colors.cream }]}>
              {t(`wardrobe.empty.${category}.add`)}
            </Text>
          </Pressable>
        </View>
      );
    case 'away': {
      const words = view.away.map(({ status }) => t(`wardrobe.awayWords.${status}`));
      return (
        <View style={styles.state}>
          <View
            accessibilityRole="list"
            accessibilityLabel={t(`wardrobe.empty.${category}.where`)}
            style={styles.away}
          >
            {view.away.map(({ status, count }) => (
              <View key={status} accessible style={styles.awayItem}>
                <StatusIcon status={status} size={AWAY_ICON} glyph={AWAY_GLYPH} />
                <Text style={[styles.awayText, { color: colors.ink }]}>
                  <Text style={styles.awayCount}>{count}</Text> {t(`wardrobe.away.${status}`)}
                </Text>
              </View>
            ))}
          </View>
          <View style={styles.awayGap} />
          {title(t(`wardrobe.empty.${category}.none`))}
          <Text style={[styles.text, { color: colors.inkSecondary }]}>
            {t(`wardrobe.empty.${category}.allAway`, {
              list: joinList(words, t('wardrobe.or')),
            })}
          </Text>
          {seeAll}
          <Pressable accessibilityRole="link" onPress={onSortLaundry} style={styles.link}>
            <Text style={[styles.linkText, { color: colors.controlInk }]}>
              {t('wardrobe.sortLaundry')}
            </Text>
            <Icon name="arrowRight" size={16} color={colors.controlInk} />
          </Pressable>
        </View>
      );
    }
    case 'none':
      return (
        <View style={styles.state}>
          {title(t(`wardrobe.empty.${category}.noMatch`))}
          {seeAll}
        </View>
      );
    default: {
      const never: never = view;
      return never;
    }
  }
}

const styles = StyleSheet.create({
  state: { alignItems: 'center', paddingHorizontal: spacing.space24 },
  silhouetteGap: { height: 18 },
  awayGap: { height: 30 },
  title: {
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 26,
    letterSpacing: -0.52,
    lineHeight: 29,
    textAlign: 'center',
  },
  text: {
    marginTop: spacing.space10,
    maxWidth: 270,
    fontFamily: fontFamilies.text,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  pill: {
    marginTop: 26,
    height: PILL_HEIGHT,
    paddingHorizontal: spacing.space24,
    borderRadius: PILL_HEIGHT / 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space8,
  },
  seeAll: { marginTop: 26 },
  pillText: { fontFamily: fontFamilies.text, fontSize: 15, fontWeight: '600' },
  away: { flexDirection: 'row', gap: AWAY_GAP },
  awayItem: { alignItems: 'center', gap: spacing.space8 },
  awayText: { fontFamily: fontFamilies.text, fontSize: 14 },
  awayCount: {
    fontFamily: fontFamilies.display,
    fontSize: 18,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  link: {
    marginTop: spacing.space14,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space6,
  },
  linkText: {
    fontFamily: fontFamilies.text,
    fontSize: 15,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
