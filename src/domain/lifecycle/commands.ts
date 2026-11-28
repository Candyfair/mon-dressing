import type { Location } from '../types';

// Statuses offered by the Wardrobe long press (SPEC §8.4): a location, or the
// "to iron" flag which is independent from the location.
export type WardrobeStatus = Location | 'toIron';

// Where a status set by hand comes from.
export type StatusSource = 'wardrobe' | 'today';

export type SortDestination = 'airing' | 'dirty' | 'stored';

// Where a worn piece came back from (the balcony or the drying rack), and since when.
export interface WearRestore {
  place: Location;
  arrivedAt: Date;
}

export type LifecycleCommand =
  // Outfit validated on Today, or probable outfit sorted in the evening (SPEC §8.2, §8.5).
  | { type: 'wear'; outfitId: string; source: 'today' | 'eveningSort' }
  // Takes back the wear of that outfit: validation cancelled on Today, or a
  // validated piece left unsorted in the evening, so not worn (SPEC §8.5).
  // `restore` is where the wear took the piece from, read from the history,
  // or null when it did not move it or something moved it since (§8.4).
  | {
      type: 'unwear';
      outfitId: string;
      source: 'today' | 'eveningSort';
      restore: WearRestore | null;
    }
  // Evening sort of a worn piece (SPEC §8.5).
  | { type: 'sort'; to: SortDestination; outfitId: string }
  // Laundry actions (SPEC §8.4, design/specs/06-linge.md).
  | { type: 'washDone' }
  | { type: 'markDry'; source: 'laundry' | 'automatic' }
  | { type: 'putAway' }
  | { type: 'ironed' }
  // Wardrobe long press, or Today's day fan (SPEC §9.3): set any status, or
  // release an active one. No wear is counted.
  | { type: 'setStatus'; status: WardrobeStatus; source: StatusSource }
  | { type: 'clearStatus'; status: WardrobeStatus; source: StatusSource };
