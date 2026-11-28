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
  isAlreadyDirty,
  putAwayTheRest,
  recommendedSort,
  type SortChoices,
  sortPhase,
  sortStart,
  sortSummary,
  unsortedPieces,
} from '../../domain/eveningSort';
import type { SortDestination } from '../../domain/lifecycle';
import { SLOTS } from '../../domain/types';
import type { RadialAction, RadialRecommendation } from '../../ui/radialMenuContext';
import type { useToday } from './useToday';

// The sort time of the « Soir » development tool: from midnight.
const DEV_SORT_TIME = '00:00';

// setTimeout keeps its delay in 32 bits: longer waits fire at once.
const MAX_WAIT = 2 ** 31 - 1;

const DESTINATIONS: readonly string[] = ['airing', 'dirty', 'stored'];
const isDestination = (id: string): id is SortDestination => DESTINATIONS.includes(id);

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
  const update = (change: (state: NonNullable<typeof sort>) => NonNullable<typeof sort>) =>
    setSort((state) => (state === null ? state : change(state)));

  // « Aérer plutôt que laver ? »: the answer is written at once (a setting,
  // not the sort) and kept here, the settings being read once per screen.
  const [airingAnswer, setAiringAnswer] = useState<boolean | null>(null);
  const airingSetting = airingAnswer ?? settings.airingEnabled;
  // Only turned off airing leaves « Aérer » out; until it is chosen, it is offered.
  const airingEnabled = airingSetting !== false;
  const wornToday = day.status === 'validated' ? piecesOf(day.selection) : [];
  const recommended = (id: string): SortDestination | null => {
    const piece = pieces.get(id);
    if (!piece) return null;
    return recommendedSort(piece, { wornToday: wornToday.includes(id), airingEnabled });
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

  /**
   * The fan of a piece: Aérer, Au sale, Ranger (Candice, 21/11/2026: Favori
   * is not a sort). The choice made is highlighted, else the advised one.
   */
  const menuFor = (
    id: string,
  ): { actions: readonly RadialAction[]; recommendation?: RadialRecommendation } => {
    const destination = (
      choice: SortDestination,
      label: string,
      icon: RadialAction['icon'],
      status?: RadialAction['status'],
    ): RadialAction => ({ id: choice, label, icon, status, active: choices[id] === choice });
    const actions: RadialAction[] = [
      // Airing off: the option is not offered (design spec 04).
      ...(airingEnabled
        ? [destination('airing', t('garmentActions.airShort'), 'airing', 'Balcon')]
        : []),
      destination('dirty', t('garmentActions.dirty'), 'washingMachine', 'Sale'),
      destination('stored', t('garmentActions.putAway'), 'wardrobe'),
    ];
    const piece = pieces.get(id);
    const chosen = choices[id];
    const highlighted = chosen ?? recommended(id);
    const action = actions.find((candidate) => candidate.id === highlighted);
    if (!action) return { actions };
    const kind = chosen === undefined ? 'recommended' : 'selected';
    return {
      actions: actions.map((candidate) =>
        candidate === action
          ? {
              ...candidate,
              accessibilityLabel: t(`garmentActions.${kind}Action`, { action: candidate.label }),
            }
          : candidate,
      ),
      recommendation: {
        actionId: action.id,
        // Sent to the laundry during the day: said, not imposed (Candice, 28/11/2026).
        label:
          action.id === 'dirty' && piece !== undefined && isAlreadyDirty(piece)
            ? t('garmentActions.alreadyDirty')
            : t(`garmentActions.${kind}`, { action: action.label.toLocaleLowerCase('fr') }),
      },
    };
  };
  /** Releasing on the chosen option drops it: the advice comes back. */
  const select = (id: string, actionId: string) => {
    if (!isDestination(actionId)) return;
    update((state) => ({ ...state, choices: chooseSort(state.choices, id, actionId) }));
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
    if (!result.ok) return false;
    readAgain();
    today.refresh();
    AccessibilityInfo.announceForAccessibility(t('today.sort.done'));
    return true;
  };

  const sortedAt = day.status === 'none' ? null : (day.sortedAt?.getTime() ?? null);
  // Once sorted: what each worn piece became, as it was at the sort.
  const sortedOutfitId = phase === 'sorted' && day.status === 'validated' ? day.id : null;
  const summary = useMemo(
    () =>
      sortSummary(
        sortedOutfitId === null || sortedAt === null
          ? {}
          : sortedChoices(db, sortedOutfitId, new Date(sortedAt)),
      ),
    [sortedOutfitId, sortedAt],
  );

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
    const sorted = sortSummary(worn);
    return {
      summary: sorted,
      total: Object.keys(worn).length,
      washes: {
        today: sorted.airing,
        month:
          washesAvoidedThisMonth(db, wardrobe.id, new Date(), wardrobe.timeZone) + sorted.airing,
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
    summary,
    sortedTotal: summary.dirty + summary.airing + summary.stored,
    washesThisMonth,
    outcome,
  };
}
