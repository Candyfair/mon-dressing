import { randomUUID } from 'expo-crypto';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, AppState } from 'react-native';

import { db } from '../../db/client';
import { loadEngineGarments, yesterdayOutfit } from '../../db/repositories/engineInputs';
import { applyLifecycle, settleDrying } from '../../db/repositories/garmentLifecycle';
import { garmentThumbnails, setFavorite } from '../../db/repositories/garments';
import {
  saveProbableOutfit,
  todayOutfit,
  type DayValidation,
  undoValidation,
  validateOutfit,
} from '../../db/repositories/outfits';
import type { SubtypeKey } from '../../domain/catalogue/subtypes';
import {
  type EngineGarment,
  isAvailable,
  type OutfitSelection,
  statementCount,
  suggestDay,
} from '../../domain/engine';
import type { StatusAction } from '../../domain/statusMenu';
import { type DevGuided, type GuidedStage, moveToStage } from '../dev/guidedStageList';
import {
  choiceFromSelection,
  chosenOutfit,
  firstWornIn,
  frozenSuggestion,
  hiddenBottom,
  initialChoice,
  type KeptOutfit,
  hasAnyPiece,
  missingPieces,
  layerStatuses,
  lockedLayers,
  rowStatuses,
  LOCKED_ROWS,
  type OutfitChoice,
  type OutfitRow,
  otherRowOf,
  tileRows,
  withAddedPieces,
  withChosenOthers,
  withPieceIn,
} from './outfitChoice';
import { useDayWeather } from './useDayWeather';

const NO_IDS: readonly string[] = [];

/** What only the display needs: it never changes the suggestion. */
interface PieceLook {
  // The garment's name, else its type (« Pull »).
  label: string;
  // Relative photo path (cutout, else original); null for the reference
  // wardrobe, which has no photos.
  photo: string | null;
}

/** A garment as Today shows it. */
export interface TodayPiece extends EngineGarment, PieceLook {}

interface LoadedWardrobe {
  garments: readonly EngineGarment[];
  looks: Readonly<Record<string, PieceLook>>;
  // Development reference wardrobe: its garments are not in the database, so
  // nothing about the outfit is stored.
  reference: boolean;
}

function loadWardrobe(
  wardrobeId: string,
  typeLabel: (subtype: SubtypeKey) => string,
  devGuided: DevGuided,
): LoadedWardrobe {
  const real = loadEngineGarments(db, wardrobeId);
  let garments: readonly EngineGarment[] = real;
  // Development only: an empty wardrobe (fresh install) shows the reference
  // one, and the guided stages a cut-down copy of it.
  if (__DEV__ && (real.length === 0 || devGuided.stage !== 'off')) {
    const dev =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- only loaded in development
      require('../dev/guidedStages') as typeof import('../dev/guidedStages');
    garments = dev.devWardrobe(devGuided, real);
  }
  const looks = Object.fromEntries(
    garmentThumbnails(db, wardrobeId).map((row): [string, PieceLook] => [
      row.id,
      { label: row.name ?? typeLabel(row.subtype), photo: row.photoPath },
    ]),
  );
  return { garments, looks, reference: garments !== real };
}

// The same content keeps its object, so that what depends on it stays put.
function keepIfSame<T>(current: T, fresh: T): T {
  return JSON.stringify(current) === JSON.stringify(fresh) ? current : fresh;
}

/**
 * Today's state: the day, the engine's suggestion and the user's choice on
 * top of it (local state: SQLite stays the only stored truth, SPEC §11.2).
 * Once validated, the outfit comes from the database and is frozen for the
 * day (SPEC §7); tapping the button again undoes the validation.
 */
export function useToday() {
  const { t } = useTranslation();
  const day = useDayWeather();
  const { date, wardrobe, context, settings, weather } = day;

  // Development only: the guided Today on the reference wardrobe.
  const [devGuided, setDevGuided] = useState<DevGuided>(() => ({
    stage: 'off',
    since: new Date(),
  }));
  const setDevStage = (stage: GuidedStage) =>
    setDevGuided((current) => moveToStage(current, stage, new Date()));
  const load = useCallback(
    () => loadWardrobe(wardrobe.id, (subtype) => t(`subtypes.${subtype}`), devGuided),
    [wardrobe.id, t, devGuided],
  );
  const [loaded, setLoaded] = useState(load);
  const show = useCallback((fresh: LoadedWardrobe) => {
    setLoaded((current) => ({
      garments: keepIfSame(current.garments, fresh.garments),
      looks: keepIfSame(current.looks, fresh.looks),
      reference: fresh.reference,
    }));
  }, []);
  const reload = useCallback(() => show(load()), [show, load]);

  // The day's validated outfit, read again for a new day or back on Today.
  const readFrozen = useCallback(
    () => ({ date, outfit: todayOutfit(db, wardrobe.id, date) }),
    [date, wardrobe.id],
  );
  const [frozenState, setFrozenState] = useState<{ date: string; outfit: DayValidation }>(
    readFrozen,
  );
  let frozen = frozenState.outfit;
  if (frozenState.date !== date) {
    const fresh = readFrozen();
    frozen = fresh.outfit;
    setFrozenState(fresh);
  }

  // « Ajouter la pièce portée » at the evening sort (design spec 04): the row,
  // when the burst add opened, and the outfit then shown, kept on the way back.
  const addingWorn = useRef<{ row: OutfitRow; since: Date; kept: KeptOutfit } | null>(null);
  // The pieces added at the evening sort, for the day: not in the outfit's
  // rows until « Terminer le tri » writes them.
  const [wornAlso, setWornAlso] = useState<{ date: string; ids: readonly string[] }>({
    date,
    ids: [],
  });
  const addedToday = wornAlso.date === date ? wornAlso.ids : NO_IDS;
  // The other pieces chosen for the day (SPEC §9.3): first in their rows
  // until tomorrow, kept in memory only.
  const [chosenOthers, setChosenOthers] = useState<{ date: string; ids: readonly string[] }>({
    date,
    ids: [],
  });
  const chosenToday = chosenOthers.date === date ? chosenOthers.ids : NO_IDS;

  const { garments, looks, reference } = loaded;
  const pieces = useMemo(
    () =>
      new Map(
        garments.map((garment): [string, TodayPiece] => [
          garment.id,
          { ...garment, ...(looks[garment.id] ?? { label: garment.id, photo: null }) },
        ]),
      ),
    [garments, looks],
  );
  const suggestion = useMemo(
    () =>
      suggestDay(
        {
          date,
          timeZone: wardrobe.timeZone,
          garments,
          context,
          settings,
          yesterday: yesterdayOutfit(db, wardrobe.id, date),
        },
        weather,
      ),
    [date, wardrobe, garments, context, weather, settings],
  );

  // The bottom a validated dress hides is not worn, so not stored: it is kept
  // here for the day, until the app closes.
  const [keptBottom, setKeptBottom] = useState<{ date: string; id: string | null }>({
    date,
    id: null,
  });
  const frozenBottom = keptBottom.date === date ? keptBottom.id : null;

  // A frozen outfit is drawn from what was validated, not from the engine.
  const frozenSelection = frozen.status === 'validated' ? frozen.selection : null;
  const kept = useMemo<KeptOutfit | null>(
    () => (frozenSelection ? { selection: frozenSelection, hiddenBottom: frozenBottom } : null),
    [frozenSelection, frozenBottom],
  );
  const shown = useMemo(
    () =>
      withAddedPieces(
        kept ? frozenSuggestion(kept) : withChosenOthers(suggestion, chosenToday),
        addedToday,
        pieces,
      ),
    [kept, suggestion, chosenToday, addedToday, pieces],
  );

  // A new suggestion (the forecast arrived) starts the choice again; after an
  // undo, it starts from the outfit that was validated.
  const [state, setState] = useState<{
    suggestion: typeof shown;
    choice: OutfitChoice;
    // The outfit to keep across a new suggestion; `refill` false at the sort.
    carryOver: { kept: KeptOutfit; refill: boolean } | null;
  }>(() => ({ suggestion: shown, choice: initialChoice(shown), carryOver: null }));
  let { choice } = state;
  if (state.suggestion !== shown) {
    choice = state.carryOver
      ? choiceFromSelection(shown, state.carryOver.kept, pieces, { refill: state.carryOver.refill })
      : initialChoice(shown);
    setState({ suggestion: shown, choice, carryOver: null });
  }
  // Back on Today: garments may have been added or edited. A new photo or name
  // only changes the display: the suggestion and the choice stay.
  useFocusEffect(
    useCallback(() => {
      // Pieces dry since the last visit are on the drying rack, hence available.
      settleDrying(db, { now: new Date(), newId: randomUUID });
      const fresh = load();
      show(fresh);
      setFrozenState(readFrozen());
      const adding = addingWorn.current;
      addingWorn.current = null;
      if (adding === null) return;
      // Nothing saved: the outfit shown has not changed.
      const saved = fresh.garments.filter(
        (garment) => garment.createdAt.getTime() >= adding.since.getTime(),
      );
      if (saved.length === 0) return;
      // The new garments renew the suggestion: the outfit shown is kept, with
      // the first piece saved for the row.
      const worn = firstWornIn(saved, adding.row, adding.since);
      const selection = worn
        ? { ...adding.kept.selection, [worn.slot]: worn.id }
        : adding.kept.selection;
      if (worn) {
        setWornAlso((current) => ({
          date,
          ids: [...(current.date === date ? current.ids : []), worn.id],
        }));
      }
      setState((current) => ({
        ...current,
        // At the sort: only what was worn, nothing refilled.
        carryOver: {
          kept: {
            ...adding.kept,
            selection,
            hiddenBottom: worn ? null : adding.kept.hiddenBottom,
          },
          refill: false,
        },
      }));
    }, [load, show, readFrozen, date]),
  );

  // A gesture that ends after a new suggestion belongs to the old one.
  const setChoice = (update: (current: OutfitChoice) => OutfitChoice) =>
    setState((current) =>
      current.suggestion === shown ? { ...current, choice: update(current.choice) } : current,
    );

  const outfit = chosenOutfit(choice, shown, pieces);
  const missing = missingPieces(outfit);
  // An incomplete outfit can be worn, with at least one piece (SPEC §7).
  const noPiece = !hasAnyPiece(outfit);
  const isFrozen = frozenSelection !== null;

  /** The outfit shown, to keep across a new suggestion, its tile rows too. */
  const keptNow = (): KeptOutfit => ({
    selection: outfit,
    hiddenBottom: hiddenBottom(choice, shown, pieces),
    onTile: tileRows(choice, shown),
  });
  const deps = () => ({ now: new Date(), newId: randomUUID });
  /** Validates the outfit shown; true when it is now frozen. */
  const validate = (): boolean => {
    if (reference || isFrozen || noPiece) return false;
    const result = validateOutfit(
      db,
      { wardrobeId: wardrobe.id, date, context, selection: outfit },
      deps(),
    );
    if (!result.ok) return false;
    setKeptBottom({ date, id: hiddenBottom(choice, shown, pieces) });
    setFrozenState(readFrozen());
    reload();
    AccessibilityInfo.announceForAccessibility(t('today.validatedAnnouncement'));
    return true;
  };
  /** Undoes the day's validation; true when it is undone. */
  const undo = (): boolean => {
    if (reference || kept === null) return false;
    if (!undoValidation(db, wardrobe.id, date, deps()).ok) return false;
    setState((current) => ({ ...current, carryOver: { kept, refill: true } }));
    setFrozenState(readFrozen());
    reload();
    AccessibilityInfo.announceForAccessibility(t('today.undoneAnnouncement'));
    return true;
  };

  // Evening safety net (SPEC §8.5): the outfit shown when the app leaves the
  // screen or the sort starts, read from the latest render.
  const latest = useRef({ reference, isFrozen, outfit, noPiece, date, context });
  useEffect(() => {
    latest.current = { reference, isFrozen, outfit, noPiece, date, context };
  });
  const saveProbable = useCallback(() => {
    const current = latest.current;
    if (current.reference || current.isFrozen) return;
    saveProbableOutfit(
      db,
      {
        wardrobeId: wardrobe.id,
        date: current.date,
        context: current.context,
        selection: current.noPiece ? null : current.outfit,
      },
      { now: new Date(), newId: randomUUID },
    );
  }, [wardrobe.id]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (appState) => {
      if (appState === 'background') saveProbable();
    });
    return () => subscription.remove();
  }, [saveProbable]);

  /**
   * The evening sort starts from the probable outfit's pieces, nothing
   * else. One chosen among the others but forgotten since (the app was
   * closed) is chosen again, so that its row offers it.
   */
  const startFrom = (selection: OutfitSelection) => {
    const kept = { selection, hiddenBottom: null };
    const chosenAgain = Object.values(selection).filter(
      (id) => !chosenToday.includes(id) && otherRowOf(shown, id) !== undefined,
    );
    if (chosenAgain.length > 0) {
      setChosenOthers({ date, ids: [...chosenToday, ...chosenAgain] });
    }
    setState((current) => ({
      ...current,
      choice: choiceFromSelection(current.suggestion, kept, pieces, { refill: false }),
      // Once the chosen pieces are back in their rows, the same choice.
      carryOver: chosenAgain.length > 0 ? { kept, refill: false } : current.carryOver,
    }));
  };
  /** « Ajouter la pièce portée »: the burst add opens for `row`. */
  const addWornIn = (row: OutfitRow) => {
    addingWorn.current = {
      row,
      since: new Date(),
      kept: keptNow(),
    };
  };
  /**
   * The day fan's status (SPEC §9.3), written at once. The outfit shown is
   * kept: a piece still available stays, one that is not leaves its row,
   * which starts again on the engine's first piece. Null when not written.
   */
  const applyStatus = (garmentId: string, action: StatusAction): { left: boolean } | null => {
    if (reference || isFrozen) return null;
    const now = new Date();
    try {
      if (action.type === 'favorite') {
        setFavorite(db, garmentId, action.isFavorite, { now });
      } else if (
        !applyLifecycle(db, [{ garmentId, command: action.command }], { now, newId: randomUUID }).ok
      ) {
        return null;
      }
    } catch {
      return null;
    }
    const fresh = load();
    show(fresh);
    setState((current) => ({
      ...current,
      carryOver: { kept: keptNow(), refill: true },
    }));
    // A status changes only where the piece is, not its wears nor the weather:
    // availability alone decides whether the engine keeps it in its row.
    const garment = fresh.garments.find((candidate) => candidate.id === garmentId);
    return {
      left: garment === undefined || !isAvailable(garment, settings),
    };
  };
  /**
   * A piece chosen among the others (SPEC §9.3): first in its row for the
   * day, shown at once; the other rows keep their pieces.
   */
  const chooseOther = (garmentId: string) => {
    const garment = pieces.get(garmentId);
    if (reference || isFrozen || !garment) return;
    setChosenOthers((current) => ({
      date,
      ids: [
        ...(current.date === date ? current.ids.filter((id) => id !== garmentId) : []),
        garmentId,
      ],
    }));
    setState((current) => ({
      ...current,
      carryOver: { kept: withPieceIn(keptNow(), garment), refill: true },
    }));
  };
  /** After the evening sort: the day's outfit and the garments changed. */
  const refresh = () => {
    setFrozenState(readFrozen());
    reload();
  };

  return {
    ...day,
    suggestion: shown,
    pieces,
    choice,
    setChoice,
    outfit,
    missing,
    noPiece,
    frozen: isFrozen,
    validate,
    undo,
    reference,
    saveProbable,
    startFrom,
    addWornIn,
    applyStatus,
    chooseOther,
    refresh,
    // The rows the engine asked for today: an empty one offers its silhouette.
    proposedRows: suggestion.proposedRows,
    // Silhouettes, laundry slots and « Encore… », until the outfit is validated.
    rows: isFrozen
      ? LOCKED_ROWS
      : rowStatuses(choice, shown, pieces, garments, (garment) => isAvailable(garment, settings)),
    layers: isFrozen
      ? lockedLayers(choice)
      : layerStatuses(choice, shown, garments, (garment) => isAvailable(garment, settings)),
    // The discreet indicator shows from two (SPEC §4.5).
    statementPieces: statementCount(outfit, pieces),
    devStage: devGuided.stage,
    setDevStage,
  };
}
