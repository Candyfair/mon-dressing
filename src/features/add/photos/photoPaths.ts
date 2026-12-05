// Garment photo layout under the app documents directory (DATA_MODEL.md §1):
// the database stores these relative paths, never absolute URIs, so a backup
// or an export restored on another device still finds its photos.
const PHOTOS_DIRECTORY = 'photos';

export function garmentPhotoDirectory(garmentId: string): string {
  return `${PHOTOS_DIRECTORY}/${garmentId}`;
}

export function originalPhotoPath(garmentId: string): string {
  return `${garmentPhotoDirectory(garmentId)}/original.jpg`;
}

// PNG with alpha, as returned by the cutout module.
export function cutoutPhotoPath(garmentId: string): string {
  return `${garmentPhotoDirectory(garmentId)}/cutout.png`;
}

/**
 * New name for a photo turned in place (« Pivoter la photo »): same folder
 * and kind, with a token, e.g. `photos/<id>/original-1a2b3c4d.jpg`. A new
 * name makes every screen load the turned picture instead of a cached one.
 */
export function turnedPhotoPath(relativePath: string, token: string): string {
  const match = /^(.*\/)?([^/.-]+)(?:-[^/.]*)?(\.[^/.]+)$/.exec(relativePath);
  if (!match) {
    throw new Error(`Unexpected photo path: ${relativePath}`);
  }
  return `${match[1] ?? ''}${match[2]}-${token}${match[3]}`;
}
