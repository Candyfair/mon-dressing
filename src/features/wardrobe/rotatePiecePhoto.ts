import type { StoredPhotos } from '../add/photos/photoStore';

/** What a quarter turn of a saved piece does to its files and its row. */
export interface RotationEffects {
  /** Renders the turned photos under new names (rotateGarmentPhotos). */
  turn: (photos: StoredPhotos) => Promise<StoredPhotos>;
  /** Saves them on the piece; false when the piece changed meanwhile. */
  save: (from: StoredPhotos, to: StoredPhotos) => boolean;
  /** Deletes photos no piece uses any more. */
  discard: (photos: StoredPhotos) => void;
}

/**
 * « Pivoter la photo » on a saved piece. The old photos are deleted only once
 * the new ones are saved; turned photos that could not be saved (an error, a
 * « Réessayer » or a deletion during the turn) are deleted instead. Returns
 * whether the turn was saved.
 */
export async function rotatePiecePhoto(
  photos: StoredPhotos,
  { turn, save, discard }: RotationEffects,
): Promise<boolean> {
  const turned = await turn(photos);
  let saved: boolean;
  try {
    saved = save(photos, turned);
  } catch (error) {
    discard(turned);
    throw error;
  }
  discard(saved ? photos : turned);
  return saved;
}
