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
