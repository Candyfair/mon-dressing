import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { devCleanWardrobe, devResetDay } from '../dev/devResetDay';
import { DevTodayTools } from '../dev/DevTodayTools';
import { GlassStage } from '../../ui/GlassStage';
import { Icon } from '../../ui/Icon';
import { motion } from '../../ui/motion';
import { sideTabIcon, tabBarBottom } from '../../ui/TabBar';
import { type SideTabName, useShowTabBadges } from '../../ui/tabBadges';
import { useTheme } from '../../ui/theme';
import { WeatherBackground } from '../../ui/WeatherBackground';
import { fontFamilies, size, spacing } from '../../ui/tokens';
import { AiringInvite } from './AiringInvite';
import { AskButton } from './AskButton';
import { IMPACT_TOTAL } from './sortButtonMotion';
import { ConfirmOutfitButton } from './ConfirmOutfitButton';
import { DayProgramSheet } from './DayProgramSheet';
import { StillNeeded } from './StillNeeded';
import { formatShortDate } from './formatHeader';
import { joinList } from '../shared/joinList';
import type { RowSlot } from '../../domain/engine';
import type { SortChoices } from '../../domain/eveningSort';
import type { SortDestination } from '../../domain/lifecycle';
import { lockedLayers, rowsIn, sortRowStatuses, withoutOthers } from './outfitChoice';
import { SortEnding } from './SortEnding';
import { type Flight, SortFlights } from './SortFlights';
import { SORT_HEADER_HEIGHT, SortHeader } from './SortHeader';
import {
  type FanOrigin,
  OUTFIT_HEIGHT,
  OUTFIT_WIDTH,
  type PlacedPiece,
  placedPieces,
  type RowArrival,
  TodayOutfit,
} from './TodayOutfit';
import { tabOfStatus } from './fanStatuses';
import { useDayFan } from './useDayFan';
import { useEveningSort } from './useEveningSort';
import { useToday } from './useToday';
import { useTomorrow } from './useTomorrow';
import { ValidationStamp } from './ValidationStamp';
import { WEATHER_HEADER_HEIGHT, WeatherHeader } from './WeatherHeader';

// Vertical layout of the 375 × 812 pt reference (DESIGN-SYSTEM "L'écran
// Aujourd'hui"): header 6 pt under the status bar (50 pt), outfit 12 pt under
// the header (194 pt), 16 pt above the menu (684 pt).
const HEADER_GAP = spacing.space6;
const HEADER_HEIGHT = WEATHER_HEADER_HEIGHT;
const OUTFIT_GAP_TOP = 12;
const OUTFIT_GAP_BOTTOM = spacing.space16;
// The notes sit at the bottom left, the last one on the line of the confirm
// button, left of the shoes: nothing is ever drawn there, layer 2 being
// level with the bottom (Candice, S7). « Encore 1 haut… » wraps to fit.
const INDICATOR_LINE = 16;
const NOTES_GAP = spacing.space8;
const INDICATOR_ICON = 16;
// The confirm button's right edge, from the screen's.
const CONFIRM_RIGHT = spacing.space40;
// « Ranger le reste » sits left of « Terminer le tri », on its line.
const PUT_AWAY_RIGHT = CONFIRM_RIGHT + size.sizeCta + spacing.space8;
// The sort card ends 8 pt above the outfit (X1 mockup).
const SORT_GAP = spacing.space8;
// « Tout est rangé » 114 pt under the card (AA2 mockup: 300 − 186 pt).
const ENDING_GAP = 114;
// Where each piece flies at the end of the sort: an aired piece is worn
// again like a stored one, and a piece not worn goes back to its place
// (Candice, 21-22/11/2026).
function tabOf(choice: SortDestination | null): SideTabName {
  return choice === null ? 'wardrobe' : tabOfStatus(choice);
}

/** Today (design specs 01, 02 and 03): the day's weather and the outfit to wear. */
export function TodayScreen() {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const today = useToday();
  // Development only: the « Soir » tool starts the sort whatever the time.
  const [devEvening, setDevEvening] = useState(false);
  // The program chip's choice, open over Today.
  const [choosingProgram, setChoosingProgram] = useState(false);
  const evening = useEveningSort(today, __DEV__ && devEvening);
  const sorting = evening.phase === 'sort';
  const sorted = evening.phase === 'sorted';
  // « Terminer le tri » asking hides « Ranger le reste », which it covers.
  const [finishAsking, setFinishAsking] = useState(false);
  // « Ranger le reste et terminer » confirmed: the icons appear one after
  // the other, « Terminer le tri » bounces, and the sort ends.
  const reducedMotion = useReducedMotion();
  const [puttingAway, setPuttingAway] = useState(false);
  const [reveal, setReveal] = useState<Readonly<Record<string, number>>>({});
  const [dash, setDash] = useState(0);
  const [impact, setImpact] = useState(0);
  // The end animation: it starts at once, from what the card will say, and
  // the sort is written while the pieces fly.
  const [ending, setEnding] = useState<{
    key: number;
    flights: readonly Flight[];
    outcome: ReturnType<typeof evening.outcome>;
  } | null>(null);
  const ended = sorted || ending !== null;
  // The outfit keeps its sort look under its flying copies, even once written.
  const sortView = sorting || ending !== null;
  // No others' tile at the evening sort (SPEC §9.3): its rows go through
  // their pieces only, and its layers show what the outfit holds.
  const suggestion = useMemo(
    () => (sortView ? withoutOthers(today.suggestion) : today.suggestion),
    [sortView, today.suggestion],
  );
  const layerStatus = sortView ? lockedLayers(today.choice) : today.layers;
  const showBadges = useShowTabBadges();
  // During the day, a long press sets a piece's status (SPEC §9.3); a piece
  // that leaves the outfit flies to its tab.
  const dayFan = useDayFan(today, !sortView && !ended);
  const [dayFlight, setDayFlight] = useState<{ key: number; flights: readonly Flight[] } | null>(
    null,
  );
  const dayFlights = useRef(0);
  // Per row, the last flight that left it: what it shows next fades in.
  const [arrivals, setArrivals] = useState<Partial<Record<RowSlot, RowArrival>>>({});
  const tomorrow = useTomorrow(today, ended);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(
    () => () => {
      for (const timer of timers.current) clearTimeout(timer);
    },
    [],
  );
  // Each validation plays the stamp once; an undo hides it.
  const [validations, setValidations] = useState(0);
  const [stamp, setStamp] = useState<number | null>(null);
  // Each tap on the disabled button underlines « Encore… » once more.
  const [refusals, setRefusals] = useState(0);
  // The bottom line of the validation outline, in the outfit zone's points.
  const [outlineBottom, setOutlineBottom] = useState<number | null>(null);
  // The outfit's shake at the stamp's impact: down, and half as much aside.
  const shake = useSharedValue(0);
  // At the end of the sort, the outfit goes once its flying copies show: on
  // the UI thread, at the planned moment, even while the writing holds JS.
  const outfitOpacity = useSharedValue(1);
  // Hidden from the same render as the copies' animations, so that both keep
  // time; shown again for a new day (or the « Refaire la journée » tool).
  const endingKey = ending?.key ?? null;
  useEffect(() => {
    if (endingKey !== null) {
      outfitOpacity.set(withDelay(motion.sortEnd.swap, withTiming(0, { duration: 0 })));
    }
  }, [endingKey, outfitOpacity]);
  useEffect(() => {
    if (!ended) outfitOpacity.set(1);
  }, [ended, outfitOpacity]);
  const shaken = useAnimatedStyle(() => ({
    opacity: outfitOpacity.get(),
    transform: [{ translateX: shake.get() / 2 }, { translateY: shake.get() }],
  }));
  const validate = () => {
    if (!today.validate()) return false;
    setStamp(validations + 1);
    setValidations(validations + 1);
    return true;
  };
  const undo = () => {
    if (!today.undo()) return false;
    setStamp(null);
    return true;
  };

  // The outfit zone keeps its proportions and shrinks on smaller screens.
  const headerTop = insets.top + HEADER_GAP;
  const inSort = sorting || ended;
  const stillNeeded = inSort ? [] : rowsIn(today.rows, 'neverAdded');
  const outfitTop = inSort
    ? headerTop + SORT_HEADER_HEIGHT + SORT_GAP
    : headerTop + HEADER_HEIGHT + OUTFIT_GAP_TOP;
  // During the sort, a row shows its piece, or offers to add the piece worn.
  const sortRows = sortRowStatuses(today.outfit, today.proposedRows);
  const menuTop = height - tabBarBottom(insets.bottom) - size.tabbarHeight;
  const scale = Math.min(
    1,
    (menuTop - OUTFIT_GAP_BOTTOM - outfitTop) / OUTFIT_HEIGHT,
    (width - 2 * spacing.space16) / OUTFIT_WIDTH,
  );
  const outfitBottom = outfitTop + OUTFIT_HEIGHT * scale;
  // The « Portée aujourd’hui » pill goes up astride the outline's bottom line
  // (never down, towards the menu), centred on the screen like the outfit.
  // « Encore 1 haut… » stops before the shoes, centred on the screen.
  const stillNeededWidth =
    width / 2 - (size.garmentShoes * scale) / 2 - NOTES_GAP - spacing.space16;
  const lift = outlineBottom === null ? 0 : Math.max(0, outfitBottom - (outfitTop + outlineBottom));

  // A piece of the outfit flying from where it stands to its tab.
  const flightTo = (
    placed: PlacedPiece,
    tab: SideTabName,
    choice: SortDestination | null,
    delay: number,
  ): Flight => ({
    ...placed,
    left: (width - OUTFIT_WIDTH * scale) / 2 + placed.left,
    top: outfitTop + placed.top,
    choice,
    target: sideTabIcon(tab, { width, height }, insets.bottom),
    delay,
  });

  /**
   * Writes the sort, then plays its end (design spec 04, AA2): each worn piece
   * flies to its tab, one after the other, and the tab shows « +N » as its
   * first piece lands. Reduced motion: the final state at once.
   */
  const endSort = (finalChoices?: SortChoices) => {
    const choices = finalChoices ?? evening.choices;
    const write = () => {
      if (evening.finish(finalChoices)) return;
      // Not written: the pieces come back, the badges go, the card says so.
      showBadges({});
      setEnding(null);
    };
    const { flight, badge, writeAt } = motion.sortEnd;
    const landing: Partial<Record<SideTabName, number>> = {};
    const counts: Partial<Record<SideTabName, number>> = {};
    const flights = placedPieces(suggestion, today.pieces, today.choice, layerStatus, scale).map(
      (piece, position): Flight => {
        const choice = choices[piece.piece.id] ?? null;
        const tab = tabOf(choice);
        const delay = flight.delay + position * flight.stagger;
        counts[tab] = (counts[tab] ?? 0) + 1;
        landing[tab] ??= delay + flight.grow.duration + flight.fly.duration - badge.lead;
        return flightTo(piece, tab, choice, delay);
      },
    );
    showBadges(
      Object.fromEntries(
        (Object.keys(counts) as SideTabName[]).map((tab) => [
          tab,
          { count: counts[tab] ?? 0, delay: reducedMotion ? 0 : (landing[tab] ?? 0) },
        ]),
      ),
    );
    if (reducedMotion) {
      write();
      return;
    }
    const outcome = evening.outcome(finalChoices);
    setEnding((current) => ({ key: (current?.key ?? 0) + 1, flights, outcome }));
    timers.current.push(
      // Writing holds the JS thread a moment: the animation already runs on
      // the UI thread by then.
      setTimeout(write, writeAt),
      setTimeout(() => setEnding(null), badge.outAt + badge.out),
    );
  };

  /**
   * A status chosen in the day fan: a piece no longer available flies to its
   * tab, which shows « +1 », while its row moves on to the next piece.
   * Reduced motion: no flight, the badge only. From the layer sheet, whose
   * scrim covers the tabs: neither, the sheet's carousel moves on.
   */
  const selectDayStatus = (id: string, actionId: string, from: FanOrigin) => {
    // Where the piece stands, read before the outfit changes.
    const placed = placedPieces(suggestion, today.pieces, today.choice, layerStatus, scale).find(
      (candidate) => candidate.piece.id === id,
    );
    const result = dayFan.select(id, actionId);
    if (result === null || !result.left || from === 'sheet') return;
    const { flight, badge } = motion.sortEnd;
    const landing = flight.grow.duration + flight.fly.duration;
    showBadges({
      [result.tab]: { count: 1, delay: reducedMotion ? 0 : landing - badge.lead },
    });
    if (reducedMotion || !placed) return;
    dayFlights.current += 1;
    const key = dayFlights.current;
    // A one-piece leaves the top and the bottom rows to fill.
    const arrival = { key, at: Date.now() };
    setArrivals((current) => ({
      ...current,
      [placed.row]: arrival,
      ...(placed.piece.slot === 'onePiece' ? { bottom: arrival } : {}),
    }));
    setDayFlight({ key, flights: [flightTo(placed, result.tab, null, 0)] });
    timers.current.push(
      setTimeout(
        () => setDayFlight((current) => (current?.key === key ? null : current)),
        landing + flight.fadeOut,
      ),
    );
  };

  const putAwayAndFinish = () => {
    const rest = evening.unsorted;
    const choices = evening.putAwayRest();
    const finish = () => {
      endSort(choices);
      setPuttingAway(false);
      setReveal({});
    };
    if (reducedMotion) {
      finish();
      return;
    }
    const { iconStagger, iconPop, beforeMerge, merge, afterValidation } = motion.sort;
    // The icons wait for the pill to fold back.
    const first = motion.validation.askClose.duration;
    setPuttingAway(true);
    setReveal(Object.fromEntries(rest.map((id, position) => [id, first + position * iconStagger])));
    const dashAt = first + (rest.length - 1) * iconStagger + iconPop.duration + beforeMerge;
    const impactAt = dashAt + merge.duration;
    timers.current.push(
      setTimeout(() => setDash((count) => count + 1), dashAt),
      setTimeout(() => setImpact((count) => count + 1), impactAt),
      setTimeout(finish, impactAt + IMPACT_TOTAL + afterValidation),
    );
  };
  return (
    <GlassStage behind={<WeatherBackground ambience={today.weather.ambience} />}>
      <View style={[styles.header, { top: headerTop }]}>
        {sorting && ending === null ? (
          <SortHeader
            date={formatShortDate(today.date, t)}
            phase="sort"
            sorted={evening.sortedCount}
            total={evening.total}
            failed={evening.failed}
          />
        ) : ended ? (
          // A new card, not the sort's: its end animation plays from the start.
          <SortHeader
            key="sorted"
            date={formatShortDate(today.date, t)}
            phase="sorted"
            {...(ending?.outcome ?? {
              summary: evening.summary,
              total: evening.sortedTotal,
              washes: evening.washes,
            })}
            play={ending !== null}
          />
        ) : (
          <WeatherHeader
            width={width - 2 * spacing.space16}
            date={formatShortDate(today.date, t)}
            context={today.context}
            temperatures={today.temperatures}
            lines={today.weather.lines}
            onProgramPress={() => setChoosingProgram(true)}
          />
        )}
      </View>

      {/* Once sorted, the outfit is put away: the screen empties. At the
          end, it stays under its flying copies until their photos show
          (`outfitOpacity`), then stays mounted, hidden, until the end. */}
      {!sorted || ending !== null ? (
        <Animated.View
          style={[styles.outfit, { top: outfitTop }, shaken]}
          pointerEvents={ending === null ? 'auto' : 'none'}
          accessibilityElementsHidden={ending !== null}
          importantForAccessibility={ending === null ? 'auto' : 'no-hide-descendants'}
        >
          <TodayOutfit
            suggestion={suggestion}
            pieces={today.pieces}
            choice={today.choice}
            onChoiceChange={today.setChoice}
            rowStatus={sortView ? sortRows : today.rows}
            layerStatus={layerStatus}
            onChooseOther={today.chooseOther}
            onAddPiece={(row) => {
              if (sortView) today.addWornIn(row);
              router.push('/add');
            }}
            onCheckLaundry={() => router.push('/laundry')}
            locked={sortView ? evening.rowsLocked : today.frozen}
            scale={scale}
            onOutlineBottom={setOutlineBottom}
            sort={
              sortView
                ? {
                    // At the end, only the flying copies show the choices: two
                    // translucent badges on top of each other would darken.
                    choices: ending === null ? evening.choices : {},
                    menuFor: evening.menuFor,
                    onSelect: evening.select,
                    revealDelay: (id) => reveal[id] ?? 0,
                  }
                : undefined
            }
            fan={dayFan.on ? { menuFor: dayFan.menuFor, onSelect: selectDayStatus } : undefined}
            arrivals={arrivals}
          />
        </Animated.View>
      ) : null}
      {dayFlight ? <SortFlights key={dayFlight.key} flights={dayFlight.flights} /> : null}

      {ended ? (
        <>
          <View
            style={[styles.ending, { top: headerTop + SORT_HEADER_HEIGHT + ENDING_GAP }]}
            pointerEvents="none"
          >
            <SortEnding tomorrow={tomorrow} play={ending !== null} />
          </View>
          {ending ? <SortFlights key={ending.key} flights={ending.flights} /> : null}
        </>
      ) : null}

      <View
        pointerEvents="box-none"
        style={[styles.notes, { height: outfitBottom + INDICATOR_LINE / 2 }]}
      >
        {__DEV__ ? (
          <View style={{ maxWidth: stillNeededWidth }}>
            <DevTodayTools
              guided={today.devStage}
              onGuidedChange={today.setDevStage}
              evening={devEvening}
              onEveningChange={setDevEvening}
              onResetDay={
                inSort
                  ? () => {
                      devResetDay(today.wardrobe.id, today.date);
                      evening.reload();
                    }
                  : undefined
              }
              onCleanAll={
                inSort || today.reference
                  ? undefined
                  : () => {
                      if (devCleanWardrobe(today.wardrobe.id)) today.refresh();
                    }
              }
            />
          </View>
        ) : null}
        {stillNeeded.length > 0 ? (
          <StillNeeded
            text={t('today.stillNeeded', {
              pieces: joinList(
                stillNeeded.map((row) => t(`today.stillNeededPiece.${row}`)),
                t('today.and'),
              ),
            })}
            maxWidth={stillNeededWidth}
            textStyle={[styles.indicatorText, { color: colors.inkSecondary }]}
            underline={refusals}
          />
        ) : null}
        {!inSort && today.statementPieces > 1 ? (
          <Animated.View
            entering={FadeIn.duration(motion.carousel.crossFade.duration)}
            exiting={FadeOut.duration(motion.carousel.crossFade.duration)}
            accessibilityLiveRegion="polite"
            style={styles.indicator}
          >
            <Icon name="statementPiece" size={INDICATOR_ICON} color={colors.inkSecondary} />
            <Text style={[styles.indicatorText, { color: colors.inkSecondary }]}>
              {t('today.statementPieces', { count: today.statementPieces })}
            </Text>
          </Animated.View>
        ) : null}
      </View>

      <ValidationStamp
        date={formatShortDate(today.date, t).toLocaleUpperCase(i18n.language)}
        shake={shake}
        play={stamp}
      />

      {sorting && ending === null && (evening.unsorted.length > 0 || puttingAway) ? (
        <View
          pointerEvents={finishAsking ? 'none' : 'box-none'}
          accessibilityElementsHidden={finishAsking || puttingAway}
          importantForAccessibility={finishAsking || puttingAway ? 'no-hide-descendants' : 'auto'}
          style={[
            styles.sortButton,
            styles.putAway,
            { top: outfitBottom - size.sizeCta / 2, opacity: finishAsking ? 0 : 1 },
          ]}
        >
          <AskButton
            icon="wardrobe"
            variant="putOff"
            accessibilityLabel={t('today.sort.putAwayRest', { count: evening.unsorted.length })}
            ask={{
              first: t('today.sort.putAwayAsk.first'),
              second: t('today.sort.putAwayAsk.second'),
              sentence: true,
              resetKey: evening.unsorted.join(),
            }}
            onPress={putAwayAndFinish}
            disabled={puttingAway}
            room={width - PUT_AWAY_RIGHT - spacing.space16}
            dash={{ key: dash, right: PUT_AWAY_RIGHT - CONFIRM_RIGHT }}
          />
        </View>
      ) : null}

      {sorting && ending === null ? (
        <View
          pointerEvents="box-none"
          style={[styles.sortButton, styles.confirm, { top: outfitBottom - size.sizeCta / 2 }]}
        >
          <AskButton
            icon="check"
            variant="solid"
            accessibilityLabel={t('today.sort.finish')}
            ask={
              evening.unsorted.length > 0
                ? {
                    first: t('today.sort.unsorted', { count: evening.unsorted.length }),
                    second: t('today.sort.notWorn', { count: evening.unsorted.length }),
                    resetKey: evening.unsorted.join(),
                  }
                : null
            }
            onPress={() => endSort()}
            disabled={puttingAway}
            impact={impact}
            room={width - CONFIRM_RIGHT - spacing.space16}
            onAskingChange={setFinishAsking}
          />
        </View>
      ) : null}

      <View
        style={[styles.confirm, { top: outfitBottom - size.sizeCta / 2 }, inSort && styles.gone]}
        pointerEvents={inSort ? 'none' : 'box-none'}
        accessibilityElementsHidden={inSort}
        importantForAccessibility={inSort ? 'no-hide-descendants' : 'auto'}
      >
        <ConfirmOutfitButton
          missing={today.missing}
          empty={today.noPiece}
          frozen={today.frozen}
          onPress={today.frozen ? undo : validate}
          lift={lift}
          centre={width / 2 - CONFIRM_RIGHT}
          room={width - CONFIRM_RIGHT - spacing.space16}
          onRefused={() => setRefusals((count) => count + 1)}
        />
      </View>
      {evening.asksAiring && ending === null ? (
        <AiringInvite onAnswer={evening.answerAiring} onClose={evening.putOffAiring} />
      ) : null}
      {choosingProgram ? (
        <DayProgramSheet
          date={today.date}
          context={today.context}
          changed={today.programChanged}
          onClose={() => setChoosingProgram(false)}
        />
      ) : null}
    </GlassStage>
  );
}

const styles = StyleSheet.create({
  header: { position: 'absolute', left: spacing.space16, right: spacing.space16 },
  ending: { position: 'absolute', left: 0, right: 0 },
  outfit: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  notes: {
    position: 'absolute',
    top: 0,
    left: spacing.space16,
    right: CONFIRM_RIGHT + size.sizeCta + spacing.space8,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    gap: NOTES_GAP,
  },
  indicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.space6,
  },
  indicatorText: {
    fontFamily: fontFamilies.text,
    fontSize: 13.5,
    lineHeight: 16,
    fontWeight: '500',
  },
  confirm: { position: 'absolute', right: CONFIRM_RIGHT },
  putAway: { position: 'absolute', right: PUT_AWAY_RIGHT },
  // Spans the room its pill may take, so that the pill can be touched.
  sortButton: { left: spacing.space16, alignItems: 'flex-end' },
  // Kept mounted during the sort: it does not replay its validation.
  gone: { opacity: 0 },
});
