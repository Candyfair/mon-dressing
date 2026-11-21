import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import type { SortDestination } from '../../domain/lifecycle';
import { Glass } from '../../ui/Glass';
import { Icon } from '../../ui/Icon';
import { IconButton } from '../../ui/IconButton';
import { useTheme } from '../../ui/theme';
import { fontFamilies, radius, spacing, typography } from '../../ui/tokens';
import { HEADER_TOP_MAX_MULTIPLIER } from './headerFit';

const TOP_ROW = 44;
// SortCard: a glass card 343 × 84 pt, with a 48 pt progress ring.
const CARD_HEIGHT = 84;
const RING = 48;
const RING_RADIUS = 17;
const RING_STROKE = 4;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const DONE_CHECK = 22;
export const SORT_HEADER_HEIGHT = TOP_ROW + spacing.space8 + CARD_HEIGHT;

const SUMMARY_ORDER: readonly SortDestination[] = ['dirty', 'airing', 'stored'];

type SortHeaderProps = {
  date: string;
} & (
  | { phase: 'sort'; sorted: number; total: number }
  // `total`: the pieces worn and sorted.
  | { phase: 'sorted'; summary: Record<SortDestination, number>; total: number }
);

/**
 * Today's header during the evening sort (design spec 04, SortCard): the date
 * and the settings, then the card in place of the program and the weather.
 */
export function SortHeader(props: SortHeaderProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { date, total } = props;
  const sorting = props.phase === 'sort';
  const sorted = sorting ? props.sorted : total;
  const title = sorting ? t('today.sort.title') : t('today.sort.done');
  const subtitle = sorting
    ? sorted === total
      ? t('today.sort.allSorted')
      : t('today.sort.hint')
    : SUMMARY_ORDER.filter((destination) => props.summary[destination] > 0)
        .map((destination) =>
          t(`today.sort.summary.${destination}`, { count: props.summary[destination] }),
        )
        .join(t('today.sort.summary.separator'));
  const share = total === 0 ? 0 : sorted / total;

  return (
    <View style={styles.header}>
      <View style={styles.topRow}>
        <Text
          accessibilityRole="header"
          maxFontSizeMultiplier={HEADER_TOP_MAX_MULTIPLIER}
          numberOfLines={1}
          style={[typography.date, styles.date, { color: colors.ink }]}
        >
          {date}
        </Text>
        <IconButton
          icon="settings"
          accessibilityLabel={t('today.settings')}
          onPress={() => undefined}
        />
      </View>
      <Glass kind="surface" style={[styles.card, { borderColor: colors.glassEdge }]}>
        <View style={styles.texts}>
          <Text
            maxFontSizeMultiplier={HEADER_TOP_MAX_MULTIPLIER}
            numberOfLines={1}
            adjustsFontSizeToFit
            style={[styles.title, { color: colors.ink }]}
          >
            {title}
          </Text>
          {subtitle === '' ? null : (
            <Text
              maxFontSizeMultiplier={HEADER_TOP_MAX_MULTIPLIER}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.subtitle, { color: colors.inkSecondary }]}
            >
              {subtitle}
            </Text>
          )}
        </View>
        {total > 0 ? (
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={t('today.sort.progress', { count: sorted, total })}
            style={styles.ring}
          >
            <Svg width={RING} height={RING} viewBox={`0 0 ${RING} ${RING}`}>
              <Circle
                cx={RING / 2}
                cy={RING / 2}
                r={RING_RADIUS}
                fill="none"
                stroke={colors.actionDisabled}
                strokeWidth={RING_STROKE}
              />
              <Circle
                cx={RING / 2}
                cy={RING / 2}
                r={RING_RADIUS}
                fill="none"
                stroke={colors.action}
                strokeWidth={RING_STROKE}
                strokeLinecap="round"
                strokeDasharray={[RING_LENGTH * share, RING_LENGTH]}
                transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
              />
            </Svg>
            <View style={styles.ringCentre}>
              {sorting ? (
                <Text allowFontScaling={false} style={[styles.ringText, { color: colors.ink }]}>
                  {t('today.sort.progressShort', { count: sorted, total })}
                </Text>
              ) : (
                <Icon name="check" size={DONE_CHECK} color={colors.action} />
              )}
            </View>
          </View>
        ) : null}
      </Glass>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.space8 },
  topRow: { height: TOP_ROW, flexDirection: 'row', alignItems: 'center', gap: spacing.space8 },
  date: { flex: 1, minWidth: 0 },
  card: {
    height: CARD_HEIGHT,
    borderRadius: radius.radiusCard,
    borderWidth: 1,
    paddingLeft: 18,
    paddingRight: spacing.space14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  texts: { flex: 1, minWidth: 0, gap: 5 },
  title: {
    fontFamily: fontFamilies.display,
    fontSize: 21,
    lineHeight: 23,
    fontWeight: '600',
    letterSpacing: -0.21,
  },
  subtitle: { fontFamily: fontFamilies.text, fontSize: 13, lineHeight: 16 },
  ring: { width: RING, height: RING },
  ringCentre: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: {
    fontFamily: fontFamilies.display,
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
