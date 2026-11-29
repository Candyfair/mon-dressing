import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { db } from '../../db/client';
import {
  applyLifecycle,
  type LifecycleOperation,
  settleDrying,
} from '../../db/repositories/garmentLifecycle';
import { loadLaundryGarments } from '../../db/repositories/laundry';
import { getSettings } from '../../db/repositories/settings';
import { getActiveWardrobe } from '../../db/repositories/wardrobes';
import type { LifecycleCommand } from '../../domain/lifecycle';
import { motion } from '../../ui/motion';
import {
  everythingAway,
  isAllSelected,
  type Leaving,
  laundryShelves,
  putAwayBy,
  selectableByAll,
  SHELVES,
  type ShelfName,
  type Shelves,
} from './laundryShelves';
import { keepIfSame } from '../shared/sameData';
import { useTabFocusEffect } from '../shared/tabFocus';

export type Selection = Record<ShelfName, ReadonlySet<string>>;

const NOTHING_SELECTED: Selection = {
  dirty: new Set(),
  drying: new Set(),
  onDryingRack: new Set(),
  ironing: new Set(),
};

// What each shelf's action does (SPEC §8.4).
const SHELF_COMMANDS: Record<ShelfName, LifecycleCommand> = {
  dirty: { type: 'washDone' },
  drying: { type: 'markDry', source: 'laundry' },
  onDryingRack: { type: 'putAway' },
  ironing: { type: 'ironed' },
};

function load(wardrobeId: string): Shelves {
  const now = new Date();
  settleDrying(db, { now, newId: randomUUID });
  return laundryShelves(loadLaundryGarments(db, wardrobeId), getSettings(db).dryingDelayHours);
}

/** Keeps only the selected pieces still on their shelf. */
function prune(selection: Selection, shelves: Shelves): Selection {
  const next = { ...selection };
  for (const shelf of SHELVES) {
    const ids = new Set(shelves.pieces[shelf].map((piece) => piece.id));
    next[shelf] = new Set([...selection[shelf]].filter((id) => ids.has(id)));
  }
  return next;
}

/**
 * The Laundry tab (SPEC §9.4, design spec 06): its shelves read from the
 * database, a selection per shelf kept in memory, and each shelf's action.
 */
export function useLaundry() {
  const wardrobe = useMemo(() => getActiveWardrobe(db), []);
  const [shelves, setShelves] = useState(() => load(wardrobe.id));
  const [selection, setSelection] = useState<Selection>(NOTHING_SELECTED);
  // Pieces put away, shown a moment longer while they leave with confetti.
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  const leavingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // « Tout ranger ? »'s writing, waiting for the shower's first frame.
  const writingFrame = useRef<number | null>(null);
  // A new number starts the confetti shower and the fade of what is left:
  // « Tout ranger ? » confirmed, or the Laundry emptied by its actions
  // (Candice, 29/11/2026). Null until then, and with reduced motion.
  const [celebration, setCelebration] = useState<number | null>(null);
  const reducedMotion = useReducedMotion();
  const celebrate = useCallback(() => setCelebration((current) => (current ?? 0) + 1), []);

  // A shelf's action was written: the next reload, whichever starts it, says
  // whether it emptied the Laundry.
  const wroteFromShelves = useRef(false);

  const reload = useCallback(() => {
    if (leavingTimer.current !== null) clearTimeout(leavingTimer.current);
    leavingTimer.current = null;
    setLeaving(null);
    const fresh = load(wardrobe.id);
    setShelves((current) => keepIfSame(current, fresh));
    setSelection((current) => keepIfSame(current, prune(current, fresh)));
    // A Laundry emptied by its shelves celebrates as « Tout ranger ? » does.
    if (wroteFromShelves.current && fresh.total === 0 && !reducedMotion) celebrate();
    wroteFromShelves.current = false;
  }, [wardrobe.id, reducedMotion, celebrate]);
  useEffect(
    () => () => {
      if (leavingTimer.current !== null) clearTimeout(leavingTimer.current);
      if (writingFrame.current !== null) cancelAnimationFrame(writingFrame.current);
    },
    [],
  );

  /**
   * Writes and clears the selection. False when nothing was written: the
   * shelves shown were out of date (a piece dried or moved meanwhile); the
   * reload that follows shows them as they are.
   */
  const write = (operations: readonly LifecycleOperation[]): boolean => {
    setSelection(NOTHING_SELECTED);
    return applyLifecycle(db, operations, { now: new Date(), newId: randomUUID }).ok;
  };

  // Pieces may have moved elsewhere (Today, the Wardrobe) or dried meanwhile.
  useTabFocusEffect('laundry', reload);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);
  // A piece that dries while the Laundry is open moves on its own.
  const dryAt = shelves.dryAt?.getTime() ?? null;
  useEffect(() => {
    if (dryAt === null) return;
    const timer = setTimeout(reload, Math.max(0, dryAt - Date.now()) + 1000);
    return () => clearTimeout(timer);
  }, [dryAt, reload]);

  // One shelf's selection at a time: selecting on a shelf clears the others
  // (Candice, 29/11/2026).
  const toggle = (shelf: ShelfName, id: string) =>
    setSelection((current) => {
      const ids = new Set(current[shelf]);
      if (ids.has(id)) ids.delete(id);
      else ids.add(id);
      return { ...NOTHING_SELECTED, [shelf]: ids };
    });

  const toggleAll = (shelf: ShelfName) =>
    setSelection((current) => ({
      ...NOTHING_SELECTED,
      [shelf]: isAllSelected(shelf, shelves.pieces[shelf], current[shelf])
        ? new Set<string>()
        : new Set(selectableByAll(shelf, shelves.pieces[shelf])),
    }));

  /** The shelf's action on its selection; « Déjà sec ? » takes the whole shelf when none. */
  const act = (shelf: ShelfName) => {
    // The shelves shown are already written while pieces leave.
    if (leaving !== null) return;
    const selected = [...selection[shelf]];
    const ids =
      selected.length === 0 && shelf === 'drying'
        ? shelves.pieces.drying.map((piece) => piece.id)
        : selected;
    if (ids.length === 0) return;
    const operations: LifecycleOperation[] = ids.map((garmentId) => ({
      garmentId,
      command: SHELF_COMMANDS[shelf],
    }));
    if (!write(operations)) {
      reload();
      return;
    }
    wroteFromShelves.current = true;
    // Pieces put away stay a moment on their shelf to leave with confetti.
    const gone = putAwayBy(shelf, ids, shelves.pieces);
    if (gone === null || reducedMotion) {
      reload();
      return;
    }
    setLeaving(gone);
    leavingTimer.current = setTimeout(reload, motion.laundry.putAway.reloadAfter);
  };

  /**
   * « Tout est lavé et rangé »: the washing of every shelf to the wardrobe,
   * at once under a shower of confetti (Candice, 29/11/2026).
   */
  const putEverythingAway = () => {
    if (leaving !== null) return;
    const operations = everythingAway(shelves.pieces);
    if (operations.length === 0) return;
    // The shower starts first; the writing, which holds the JS thread a
    // moment on a modest phone, waits for its first frame. Written or not
    // (shelves out of date), the reload then shows what is left.
    if (!reducedMotion) celebrate();
    writingFrame.current = requestAnimationFrame(() => {
      writingFrame.current = null;
      write(operations);
      reload();
    });
  };

  return {
    shelves,
    selection,
    leaving,
    celebration,
    timeZone: wardrobe.timeZone,
    toggle,
    toggleAll,
    act,
    putEverythingAway,
  };
}
