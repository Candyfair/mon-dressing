// Garment lifecycle state machine (SPEC §8, DATA_MODEL.md §4). Pure: the
// garment and `now` are injected; it never reads the clock or the database.
import type { EventSource, Location, Slot } from '../types';
import type { LifecycleCommand } from './commands';
import type {
  InitialLifecycle,
  LifecycleEventDraft,
  LifecycleGarment,
  LifecyclePatch,
  LifecycleState,
} from './types';

export type TransitionResult =
  | { ok: true; patch: LifecyclePatch; events: LifecycleEventDraft[] }
  | { ok: false; reason: 'notAllowed' | 'unchanged' };

// Where a command sends the garment, before the cross-cutting rules.
interface Target {
  location: Location;
  toIron: boolean;
  // A wear recorded or taken back, with its outfit; null otherwise.
  wear: { outfitId: string; event: 'worn' | 'unworn' } | null;
  // Starts a new period at the target location even when it is the current
  // one: airing a piece again after wearing it avoids another wash.
  renewsLocation: boolean;
  // The period's start when it is not now: a taken-back wear returns the
  // piece to the place and date it left.
  since: Date | null;
}

// A worn piece was available, hence in one of these locations.
const WORN_FROM: readonly Location[] = ['stored', 'airing', 'onDryingRack'];
// Wearing a piece from these puts it back in the wardrobe (SPEC §8.4).
const WEAR_BRINGS_BACK: readonly Location[] = ['airing', 'onDryingRack'];

/**
 * Whether wearing a piece moved it from `from` to `to`: back to the wardrobe
 * from the balcony or the drying rack (SPEC §8.4).
 */
export function wearBroughtBack(from: Location, to: Location | null): boolean {
  return WEAR_BRINGS_BACK.includes(from) && to === 'stored';
}

/** Whether a piece there could have been worn: available, not in the laundry. */
export function isWearable(location: Location): boolean {
  return WORN_FROM.includes(location);
}

const NOT_ALLOWED = { ok: false, reason: 'notAllowed' } as const;
const UNCHANGED = { ok: false, reason: 'unchanged' } as const;

export function transition(
  garment: LifecycleGarment,
  command: LifecycleCommand,
  now: Date,
): TransitionResult {
  const target = targetOf(garment, command);
  if (target === null || breaksShoeRule(garment, target)) {
    return NOT_ALLOWED;
  }

  const entersDrying = target.location === 'drying' && garment.location !== 'drying';
  const next = {
    location: target.location,
    // Washing resets the counter and sets "to iron" for pieces that need it.
    toIron: entersDrying ? garment.needsIroning : target.toIron,
    wearCount: entersDrying ? 0 : Math.max(0, garment.wearCount + wearDelta(target)),
  };

  const source = sourceOf(command);
  const outfitId = outfitIdOf(command);
  const patch: Partial<LifecycleState> = {};
  const events: LifecycleEventDraft[] = [];

  if (target.wear !== null) {
    events.push({ type: target.wear.event, source, outfitId: target.wear.outfitId });
  }
  if (next.location !== garment.location || target.renewsLocation) {
    patch.location = next.location;
    patch.locationSince = target.since ?? now;
    events.push({
      type: 'locationChanged',
      source,
      fromLocation: garment.location,
      toLocation: next.location,
      outfitId,
    });
  }
  if (next.toIron !== garment.toIron) {
    patch.toIron = next.toIron;
    events.push({ type: 'ironingChanged', source, toIron: next.toIron, outfitId });
  }
  if (next.wearCount !== garment.wearCount) {
    patch.wearCount = next.wearCount;
  }

  // Taking back a wear is recorded even when the counter is already at 0, so
  // that the `worn` event keeps its pair.
  if (Object.keys(patch).length === 0 && events.length === 0) {
    return UNCHANGED;
  }
  return { ok: true, patch: brand(patch), events };
}

/** Lifecycle of a garment being created: stored, clean, not to iron. No event. */
export function initialLifecycle(now: Date): InitialLifecycle {
  return brand({ location: 'stored', locationSince: now, toIron: false, wearCount: 0 });
}

function wearDelta(target: Target): number {
  if (target.wear === null) return 0;
  return target.wear.event === 'worn' ? 1 : -1;
}

function targetOf(garment: LifecycleGarment, command: LifecycleCommand): Target | null {
  const unchanged: Target = {
    location: garment.location,
    toIron: garment.toIron,
    wear: null,
    renewsLocation: false,
    since: null,
  };
  const moveFrom = (from: Location, to: Location): Target | null =>
    garment.location === from ? { ...unchanged, location: to } : null;

  switch (command.type) {
    case 'wear':
      if (!WORN_FROM.includes(garment.location)) {
        // Evening sort: it was worn, then moved during the day (to the
        // laundry, say). The wear counts where it is; the sort moves it.
        return command.source === 'eveningSort'
          ? { ...unchanged, wear: { outfitId: command.outfitId, event: 'worn' } }
          : null;
      }
      return {
        ...unchanged,
        location: WEAR_BRINGS_BACK.includes(garment.location) ? 'stored' : garment.location,
        wear: { outfitId: command.outfitId, event: 'worn' },
      };
    case 'unwear': {
      // Cancels a record: allowed wherever the garment is. It goes back only
      // from the wardrobe, where the wear put it.
      const taken = {
        ...unchanged,
        wear: { outfitId: command.outfitId, event: 'unworn' as const },
      };
      const { restore } = command;
      return restore !== null && garment.location === 'stored'
        ? { ...taken, location: restore.place, since: restore.arrivedAt }
        : taken;
    }
    case 'sort':
      // From anywhere: a piece sent to the laundry at noon may have been
      // washed and put away since; the evening choice says so (Candice,
      // 28/11/2026).
      return { ...unchanged, location: command.to, renewsLocation: command.to === 'airing' };
    case 'washDone':
      return moveFrom('dirty', 'drying');
    case 'markDry':
      return moveFrom('drying', 'onDryingRack');
    case 'putAway':
      return moveFrom('onDryingRack', 'stored');
    case 'ironed':
      // An ironed piece is hung at once: off the drying rack, into the
      // wardrobe (Candice, 29/11/2026). Elsewhere only the flag changes.
      if (!garment.toIron) return null;
      return {
        ...unchanged,
        location: garment.location === 'onDryingRack' ? 'stored' : garment.location,
        toIron: false,
      };
    case 'setStatus':
      return command.status === 'toIron'
        ? { ...unchanged, toIron: true }
        : { ...unchanged, location: command.status };
    case 'clearStatus':
      if (command.status === 'toIron') {
        return garment.toIron ? { ...unchanged, toIron: false } : null;
      }
      return moveFrom(command.status, 'stored');
    default: {
      const unreachable: never = command;
      return unreachable;
    }
  }
}

// Shoes are never washed: stored or airing, never to iron (SPEC §8.1).
const SHOE_LOCATIONS: readonly Location[] = ['stored', 'airing'];

/** Whether a garment of `slot` may be there: shoes are never washed (SPEC §8.1). */
export function canBeAt(slot: Slot, location: Location): boolean {
  return slot !== 'shoes' || SHOE_LOCATIONS.includes(location);
}

/**
 * Whether a garment where it is now may be of `slot`: a piece in the laundry
 * or to iron cannot become a pair of shoes (garment sheet, « Changer de type »).
 */
export function fitsSlot(
  slot: Slot,
  { location, toIron }: { location: Location; toIron: boolean },
) {
  return canBeAt(slot, location) && !(slot === 'shoes' && toIron);
}

function breaksShoeRule(garment: LifecycleGarment, target: Target): boolean {
  return !fitsSlot(garment.slot, target);
}

function sourceOf(command: LifecycleCommand): EventSource {
  switch (command.type) {
    case 'wear':
    case 'unwear':
    case 'markDry':
      return command.source;
    case 'sort':
      return 'eveningSort';
    case 'washDone':
    case 'putAway':
    case 'ironed':
      return 'laundry';
    case 'setStatus':
    case 'clearStatus':
      return command.source;
    default: {
      const unreachable: never = command;
      return unreachable;
    }
  }
}

function outfitIdOf(command: LifecycleCommand): string | null {
  switch (command.type) {
    case 'wear':
    case 'unwear':
    case 'sort':
      return command.outfitId;
    case 'washDone':
    case 'markDry':
    case 'putAway':
    case 'ironed':
    case 'setStatus':
    case 'clearStatus':
      return null;
    default: {
      const unreachable: never = command;
      return unreachable;
    }
  }
}

// The only place a LifecyclePatch is created.
function brand<T extends Partial<LifecycleState>>(patch: T): T & LifecyclePatch {
  return patch as T & LifecyclePatch;
}
