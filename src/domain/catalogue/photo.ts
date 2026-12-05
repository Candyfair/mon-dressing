import type { CutoutStatus } from '../types';

/** A garment's photos and the one chosen on its sheet. */
export interface GarmentPhotos {
  photoOriginalPath: string;
  photoCutoutPath: string | null;
  useCutout: boolean;
}

/**
 * Whether a garment shows its cutout: there is one, and the user did not
 * choose the original on its sheet (« Photo d’origine », SPEC §10.3).
 */
export function showsCutout<T extends GarmentPhotos>(
  photos: T,
): photos is T & { photoCutoutPath: string } {
  return photos.useCutout && photos.photoCutoutPath !== null;
}

/** The photo a garment shows. */
export function shownPhoto(photos: GarmentPhotos): string {
  return showsCutout(photos) ? photos.photoCutoutPath : photos.photoOriginalPath;
}

/**
 * The photos to turn when the user rotates a saved piece, or null while its
 * cutout is running: the cutout reads the original and would come back in
 * the old orientation.
 */
export function photosToRotate(piece: {
  photoOriginalPath: string;
  photoCutoutPath: string | null;
  cutoutStatus: CutoutStatus;
}): { originalPath: string; cutoutPath: string | null } | null {
  if (piece.cutoutStatus === 'pending') return null;
  // A cutout on the original's own file turns with it, once.
  const cutoutPath =
    piece.photoCutoutPath === piece.photoOriginalPath ? null : piece.photoCutoutPath;
  return { originalPath: piece.photoOriginalPath, cutoutPath };
}
