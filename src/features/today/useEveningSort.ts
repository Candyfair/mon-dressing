import { randomUUID } from 'expo-crypto';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, AppState } from 'react-native';

import { db } from '../../db/client';
import {
  daySort,
  finishSort,
  sortedChoices,
  washesAvoidedThisMonth,
} from '../../db/repositories/outfits';
import { setAiringEnabled } from '../../db/repositories/settings';
import type { OutfitSelection } from '../../domain/engine';
import {
  asksAiring,
  chooseSort,
  initialSortChoices,
  putAwayTheRest,
  recommendedSort,
  type SortChoices,
  type SortPiece,
  sortMenu,
  sortPhase,
  sortStart,
  sortSummary,
  unsortedPieces,
  washesAvoided,
} from '../../domain/eveningSort';
import type { SortDestination } from '../../domain/lifecycle';
import { SLOTS } from '../../domain/types';
import type { RadialAction, RadialRecommendation } from '../../ui/radialMenuContext';
import type { useToday } from './useToday';

// The sort time of the « Soir » development tool: from midnight.
const DEV_SORT_TIME = '00:00';

// setTimeout keeps its delay in 32 bits: longer waits fire at once.
const MAX_WAIT = 2 ** 31 - 1;

// The sort fan's options (design spec 04); the labels are translated in the hook.
const FAN_ACTIONS = {
  airing: { labelKey: 'garmentActions.airShort', icon: 'airing', status: 'Balcon' },
  dirty: { labelKey: 'garmentActions.dirty', icon: 'washingMachine', status: 'Sale' },
  stored: { labelKey: 'garmentActions.putAway', icon: 'wardrobe', status: undefined },
} as const satisfies Record<
  SortDestination,
  { labelKey: string; icon: RadialAction['icon']; status: RadialAction['status'] }
>;

function piecesOf(selection: OutfitSelection): string[] {
  return SLOTS.flatMap((slot) => selection[slot] ?? []);
}

/**
 * The evening sort on Today (SPEC §8.5, design spec 04). From the sort time,
 * the day's validated or probable outfit is sorted on screen; nothing is
 * written before « Terminer le tri », and closing the app loses the choices.
 */
export function useEveningSort(
  today: ReturnType<typeof useToday>,
  // Development only: the sort starts at once, whatever the time.
  devEvening = false,
) {
  const { t } = useTranslation();
  const { date, wardrobe, settings, pieces, outfit } = today;
  const eveningSortTime = devEvening ? DEV_SORT_TIME : settings.eveningSortTime;
  const start = useMemo(
    () => sortStart(date, eveningSortTime, wardrobe.timeZone),
    [date, eveningSortTime, wardrobe.timeZone],
  );

  // The day's outfit to sort, read again on focus, at the sort time, after a
  // validation or an undo, and once sorted.
  const [version, readAgain] = useReducer((count: number) => count + 1, 0);
  const day = useMemo(
    () => daySort(db, wardrobe.id, date),
    // `version` and `today.frozen` say when the database changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [wardrobe.id, date, version, today.frozen],
  );
  useFocusEffect(useCallback(() => readAgain(), []));

  // The clock moves on at the sort time, and when the app comes back.
  const [now, setNow] = useState(() => new Date());
  const { saveProbable } = today;
  useEffect(() => {
    const wait = start.getTime() - now.getTime();
    if (wait <= 0) return undefined;
    const timer = setTimeout(
      () => {
        // Nothing validated: the outfit shown is the one to sort.
        saveProbable();
        readAgain();
        setNow(new Date());
      },
      Math.min(wait, MAX_WAIT),
    );
    return () => clearTimeout(timer);
  }, [start, now, saveProbable]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState !== 'active') return;
      readAgain();
      setNow(new Date());
    });
    return () => subscription.remove();
  }, []);

  const dayPieces = day.status === 'none' ? [] : piecesOf(day.selection);
  const phase = sortPhase({
    now,
    date,
    timeZone: wardrobe.timeZone,
    eveningSortTime,
    outfit: {
      status: day.status,
      pieceCount: dayPieces.length,
      sortedAt: day.status === 'none' ? null : day.sortedAt,
    },
  });

  // The pieces sorted are the ones shown: a probable outfit's rows may change.
  const ids = piecesOf(outfit);
  const [sort, setSort] = useState<{
    // The outfit row the choices belong to.
    dayId: string;
    choices: SortChoices;
  } | null>(null);
  const dayId = day.status === 'none' ? null : day.id;
  let current = sort;
  if (phase === 'sort' && dayId !== null && sort?.dayId !== dayId) {
    // Entering the sort: a probable outfit starts from its pieces, and the
    // shoes are already put away.
    if (day.status === 'probable') today.startFrom(day.selection);
    const selection = day.status === 'none' ? {} : day.selection;
    current = {
      dayId,
      choices: initialSortChoices(
        piecesOf(selection).flatMap((id) => {
          const piece = pieces.get(id);
          return piece ? [piece] : [];
        }),
      ),
    };
    setSort(current);
  }
  if (phase !== 'sort' && sort !== null) {
    // Out of the sort: a new one starts from scratch.
    current = null;
    setSort(null);
  }
  const choices = current?.choices ?? {};
  // « Terminer le tri » could not write: said on the card until the next try.
  const [failedDay, setFailedDay] = useState<string | null>(null);
  const failed = failedDay !== null && failedDay === dayId;
  const update = (change: (state: NonNullable<typeof sort>) => NonNullable<typeof sort>) =>
    setSort((state) => (state === null ? state : change(state)));

  // « Aérer plutôt que laver ? »: the answer is written at once (a setting,
  // not the sort) and kept here, the settings being read once per screen.
  const [airingAnswer, setAiringAnswer] = useState<boolean | null>(null);
  const airingSetting = airingAnswer ?? settings.airingEnabled;
  // Only turned off airing leaves « Aérer » out; until it is chosen, it is offered.
  const airingEnabled = airingSetting !== false;
  const wornToday = day.status === 'validated' ? piecesOf(day.selection) : [];
  const recommendationFor = (piece: SortPiece): SortDestination =>
    recommendedSort(piece, { wornToday: wornToday.includes(piece.id), airingEnabled });
  const recommended = (id: string): SortDestination | null => {
    const piece = pieces.get(id);
    return piece ? recommendationFor(piece) : null;
  };

  // Closed without an answer: asked again at the next sort (Candice, 28/11/2026).
  const [airingPutOff, setAiringPutOff] = useState<string | null>(null);
  const asksAiringNow =
    phase === 'sort' && dayId !== airingPutOff && asksAiring(airingSetting, ids.map(recommended));
  /** « Activer l’aération » or « Pas maintenant », which turns it off. */
  const answerAiring = (enabled: boolean) => {
    setAiringEnabled(db, enabled);
    setAiringAnswer(enabled);
  };
  const putOffAiring = () => setAiringPutOff(dayId);

  // The fan of a piece, decided by the domain (SPEC §8.5).
  const menuOf = (id: string) => {
    const piece = pieces.get(id);
    return piece
      ? sortMenu(piece, choices[id], { airingEnabled, recommended: recommendationFor(piece) })
      : null;
  };

  // A destination as a fan action, its label translated.
  const actionOf = (destination: SortDestination): Omit<RadialAction, 'active'> => {
    const { labelKey, icon, status } = FAN_ACTIONS[destination];
    return { id: destination, label: t(labelKey), icon, status };
  };

  /** The fan's actions and its highlight, as labels. */
  const menuFor = (
    id: string,
  ): { actions: readonly RadialAction[]; recommendation?: RadialRecommendation } => {
    const menu = menuOf(id);
    if (menu === null) return { actions: [] };
    const { highlight } = menu;
    const actions = menu.destinations.map((destination): RadialAction => {
      const action = { ...actionOf(destination), active: choices[id] === destination };
      return destination === highlight?.destination
        ? {
            ...action,
            accessibilityLabel: t(`garmentActions.${highlight.kind}Action`, {
              action: action.label,
            }),
          }
        : action;
    });
    if (highlight === null) return { actions };
    const { label } = actionOf(highlight.destination);
    return {
      actions,
      recommendation: {
        actionId: highlight.destination,
        label: highlight.alreadyDirty
          ? t('garmentActions.alreadyDirty')
          : t(`garmentActions.${highlight.kind}`, { action: label.toLocaleLowerCase('fr') }),
      },
    };
  };
  /**
   * Releasing on the chosen option drops it: the advice comes back. Only an
   * option the fan offers is taken.
   */
  const select = (id: string, actionId: string) => {
    const destination = menuOf(id)?.destinations.find((offered) => offered === actionId);
    if (destination === undefined) return;
    setFailedDay(null);
    update((state) => ({ ...state, choices: chooseSort(state.choices, id, destination) }));
  };

  /**
   * « Ranger le reste »: every piece without a choice is put away. Returns the
   * choices, for « Terminer le tri » to follow before the next render.
   */
  const putAwayRest = (): SortChoices => {
    const rest = putAwayTheRest(choices, ids);
    update((state) => ({ ...state, choices: rest }));
    return rest;
  };

  const unsorted = unsortedPieces(choices, ids);
  const sortedCount = ids.length - unsorted.length;

  // The progress is announced as it moves (design spec 04).
  const announced = useRef(sortedCount);
  useEffect(() => {
    if (phase !== 'sort' || announced.current === sortedCount) return;
    announced.current = sortedCount;
    AccessibilityInfo.announceForAccessibility(
      t('today.sort.progress', { count: sortedCount, total: ids.length }),
    );
  }, [phase, sortedCount, ids.length, t]);

  // The choices of the pieces shown: a piece without one was not worn.
  const wornChoices = (finalChoices: SortChoices): SortChoices =>
    Object.fromEntries(ids.flatMap((id) => (finalChoices[id] ? [[id, finalChoices[id]]] : [])));

  /** « Terminer le tri »: writes everything at once; true when it did. */
  const finish = (finalChoices: SortChoices = choices): boolean => {
    if (phase !== 'sort' || today.reference) return false;
    setFailedDay(null);
    const result = finishSort(
      db,
      {
        wardrobeId: wardrobe.id,
        date,
        selection: outfit,
        choices: wornChoices(finalChoices),
      },
      { now: new Date(), newId: randomUUID },
    );
    if (!result.ok) {
      setFailedDay(dayId);
      AccessibilityInfo.announceForAccessibility(t('today.sort.failed'));
      return false;
    }
    readAgain();
    today.refresh();
    AccessibilityInfo.announceForAccessibility(t('today.sort.done'));
    return true;
  };

  const sortedAt = day.status === 'none' ? null : (day.sortedAt?.getTime() ?? null);
  // Once sorted: what each worn piece became, as it was at the sort.
  const sortedOutfitId = phase === 'sorted' && day.status === 'validated' ? day.id : null;
  const sorted = useMemo(
    () =>
      sortedOutfitId === null || sortedAt === null
        ? {}
        : sortedChoices(db, sortedOutfitId, new Date(sortedAt)),
    [sortedOutfitId, sortedAt],
  );
  const summary = sortSummary(sorted);

  // « N lavages évités » this month, read once sorted.
  const washesThisMonth = useMemo(
    () =>
      sortedAt === null
        ? 0
        : washesAvoidedThisMonth(db, wardrobe.id, new Date(sortedAt), wardrobe.timeZone),
    [sortedAt, wardrobe.id, wardrobe.timeZone],
  );

  /**
   * What the card will say once `finalChoices` are written, read before
   * writing them: the end animation starts at once, and the writing follows.
   */
  const outcome = (finalChoices: SortChoices = choices) => {
    const worn = wornChoices(finalChoices);
    const washes = washesAvoided(worn, pieces);
    return {
      summary: sortSummary(worn),
      total: Object.keys(worn).length,
      washes: {
        today: washes,
        month: washesAvoidedThisMonth(db, wardrobe.id, new Date(), wardrobe.timeZone) + washes,
      },
    };
  };

  /** Reads the day's outfit again, after a change made elsewhere. */
  const reload = () => {
    readAgain();
    today.refresh();
  };

  return {
    phase,
    reload,
    // A validated outfit keeps its rows; a probable one's still swipe.
    rowsLocked: day.status === 'validated',
    choices,
    recommended,
    airingEnabled,
    asksAiring: asksAiringNow,
    answerAiring,
    putOffAiring,
    menuFor,
    select,
    putAwayRest,
    unsorted,
    sortedCount,
    total: ids.length,
    finish,
    failed,
    summary,
    sortedTotal: summary.dirty + summary.airing + summary.stored,
    // « N lavages évités » once sorted: today's, and this month's with them.
    washes: { today: washesAvoided(sorted, pieces), month: washesThisMonth },
    outcome,
  };
}
