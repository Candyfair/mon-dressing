import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { LaundryGarment } from '../../db/repositories/laundry';
import type { IsoWeekday } from '../../domain/time';
import { Mascot } from '../../ui/Mascot';
import { tabBarBottom } from '../../ui/TabBar';
import { useTheme } from '../../ui/theme';
import { motion } from '../../ui/motion';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import frogWelcome from '../../../assets/mascot/frog-welcome.png';
import { ConfettiShower } from './ConfettiShower';
import { EverythingAwayLink } from './EverythingAwayLink';
import { LaundryShelf, type ShelfAction } from './LaundryShelf';
import {
  dryTime,
  hasWashing,
  isAllSelected,
  selectableByAll,
  SHELVES,
  type ShelfName,
} from './laundryShelves';
import { useLaundry } from './useLaundry';

const NONE: readonly string[] = [];

const { after } = motion.laundry;

const WEEKDAYS = {
  1: 'laundry.weekdays.1',
  2: 'laundry.weekdays.2',
  3: 'laundry.weekdays.3',
  4: 'laundry.weekdays.4',
  5: 'laundry.weekdays.5',
  6: 'laundry.weekdays.6',
  7: 'laundry.weekdays.7',
} as const satisfies Record<IsoWeekday, string>;

/**
 * The Laundry tab (SPEC §9.4, design spec 06): the four shelves in the order
 * of the cycle. An empty shelf says so while another one has pieces; an
 * empty Laundry says that everything is clean and put away, as the end of
 * the evening sort, with the frog. Everything put away at once, or the
 * Laundry emptied: a shower of confetti while what is left fades in. The
 * day's background is the tab layout's, under every tab.
 */
export function LaundryScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const {
    shelves,
    selection,
    leaving,
    celebration,
    timeZone,
    toggle,
    toggleAll,
    act,
    putEverythingAway,
  } = useLaundry();
  const { pieces } = shelves;

  const labelOf = (piece: LaundryGarment) => piece.name ?? t(`subtypes.${piece.subtype}`);

  const subtitleOf = (shelf: ShelfName) => {
    switch (shelf) {
      case 'drying': {
        if (shelves.dryAt === null) return null;
        const dry = dryTime(shelves.dryAt, new Date(), timeZone);
        const text =
          dry.day === 'today'
            ? t(`laundry.dryAt.today.${dry.part}`)
            : dry.day === 'tomorrow'
              ? t(`laundry.dryAt.tomorrow.${dry.part}`)
              : t('laundry.dryAt.later', {
                  weekday: t(WEEKDAYS[dry.day]),
                  part: t(`laundry.dryAt.parts.${dry.part}`),
                });
        return { icon: 'clock' as const, text };
      }
      case 'onDryingRack': {
        const ironing = pieces.onDryingRack.filter((piece) => piece.toIron).length;
        if (ironing === 0) return null;
        const ready = pieces.onDryingRack.length - ironing;
        const text = [
          ...(ready > 0 ? [t('laundry.rackReady', { count: ready })] : []),
          t('laundry.rackToIron', { count: ironing }),
        ].join(' · ');
        return { icon: 'dryingRack' as const, text };
      }
      case 'dirty':
      case 'ironing':
        return null;
      default: {
        const unreachable: never = shelf;
        return unreachable;
      }
    }
  };

  const actionOf = (shelf: ShelfName): ShelfAction => {
    switch (shelf) {
      case 'dirty':
        return { kind: 'pill', label: t('laundry.actions.dirty') };
      case 'drying':
        return { kind: 'link', label: t('laundry.actions.alreadyDry') };
      case 'onDryingRack':
        return { kind: 'pill', label: t('laundry.actions.onDryingRack') };
      case 'ironing':
        return { kind: 'pill', label: t('laundry.actions.ironing') };
      default: {
        const unreachable: never = shelf;
        return unreachable;
      }
    }
  };

  // The other status of a piece on two shelves: to iron on the drying rack.
  const badgeOf =
    (shelf: ShelfName) =>
    (piece: LaundryGarment): ShelfName | null => {
      if (shelf === 'onDryingRack' && piece.toIron) return 'ironing';
      if (shelf === 'ironing' && piece.location === 'onDryingRack') return 'onDryingRack';
      return null;
    };

  return (
    <View style={styles.screen}>
      <View style={[styles.header, { marginTop: insets.top + spacing.space6 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>
          {t('laundry.title')}
        </Text>
        {shelves.total > 0 ? (
          <Text style={[styles.total, { color: colors.inkSecondary }]}>
            {t('laundry.inProgress', { count: shelves.total })}
          </Text>
        ) : null}
      </View>
      {/* A new key on each celebration: the shelves go, what is left fades in. */}
      <Animated.View
        key={`body-${celebration ?? 0}`}
        style={styles.body}
        entering={
          celebration === null
            ? undefined
            : FadeIn.delay(after.in.delay).duration(after.in.duration)
        }
        exiting={FadeOut.duration(after.out)}
      >
        {shelves.total === 0 ? (
          <View style={styles.empty}>
            <Text
              accessibilityRole="header"
              accessibilityLiveRegion="polite"
              style={[styles.emptyTitle, { color: colors.ink }]}
            >
              {t('laundry.empty')}
            </Text>
            {/* Development builds try the animated Rive frog (SPEC §9.9);
                the PNG stays until the Rive outfits replace it. */}
            {__DEV__ ? (
              <Mascot style={styles.riveFrog} />
            ) : (
              <Image
                testID="laundry-frog"
                source={frogWelcome}
                accessible={false}
                style={styles.frog}
                contentFit="contain"
              />
            )}
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={{
              paddingTop: hasWashing(pieces) ? 0 : spacing.space10,
              paddingBottom: tabBarBottom(insets.bottom) + size.tabbarHeight + spacing.space16,
            }}
          >
            {hasWashing(pieces) ? (
              <View style={styles.everythingAway}>
                <EverythingAwayLink onConfirm={putEverythingAway} />
              </View>
            ) : null}
            {SHELVES.map((shelf) => (
              <LaundryShelf
                key={shelf}
                shelf={shelf}
                title={t(`laundry.shelves.${shelf}`)}
                pieces={pieces[shelf]}
                selected={selection[shelf]}
                leaving={leaving?.[shelf] ?? NONE}
                subtitle={subtitleOf(shelf)}
                emptyText={t(`laundry.emptyShelf.${shelf}`)}
                action={actionOf(shelf)}
                all={
                  shelf === 'drying' || selectableByAll(shelf, pieces[shelf]).length === 0
                    ? null
                    : { selected: isAllSelected(shelf, pieces[shelf], selection[shelf]) }
                }
                badgeOf={badgeOf(shelf)}
                labelOf={labelOf}
                onToggle={(id) => toggle(shelf, id)}
                onToggleAll={() => toggleAll(shelf)}
                onAction={() => act(shelf)}
              />
            ))}
          </ScrollView>
        )}
      </Animated.View>
      <ConfettiShower play={celebration} top={insets.top + spacing.space6 + size.sizeTap} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: size.sizeTap,
    paddingHorizontal: spacing.space16,
  },
  title: {
    flex: 1,
    fontFamily: fontFamilies.display,
    fontWeight: '600',
    fontSize: 34,
    letterSpacing: -0.68,
  },
  total: { fontFamily: fontFamilies.text, fontSize: 13 },
  everythingAway: { paddingHorizontal: spacing.space16 },
  body: { flex: 1 },
  // As « Tout est rangé » at the end of the evening sort (SortEnding).
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.space24 },
  emptyTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 30,
    lineHeight: 33,
    fontWeight: '600',
    letterSpacing: -0.6,
    textAlign: 'center',
  },
  frog: { marginTop: 26, width: size.mascot, height: size.mascot },
  riveFrog: { marginTop: 26 },
});
