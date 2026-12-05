import { randomUUID } from 'expo-crypto';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';

import { db } from '../../db/client';
import { recentSubtypes } from '../../db/repositories/garments';
import {
  type GarmentFlags,
  type GarmentSheetData,
  getGarmentSheet,
  retryCutout,
  setGarmentFlags,
  setGarmentType,
  setGarmentUsages,
  setGarmentPhotoPaths,
} from '../../db/repositories/garmentSheet';
import { photosToRotate } from '../../domain/catalogue/photo';
import type { SubtypeKey } from '../../domain/catalogue/subtypes';
import type { Usage } from '../../domain/types';
import { cutoutQueue } from '../add/cutout';
import {
  deleteGarmentPhotos,
  deleteStoredPhotos,
  photoUri,
  rotateGarmentPhotos,
  type StoredPhotos,
} from '../add/photos/photoStore';
import { reportError } from '../add/reportError';
import { rotatePiecePhoto } from './rotatePiecePhoto';

// As many recent types as the burst type sheet.
const RECENT_TYPES = 3;

const asPaths = ({ originalPath, cutoutPath }: StoredPhotos) => ({
  photoOriginalPath: originalPath,
  photoCutoutPath: cutoutPath,
});

/**
 * The garment sheet's piece, read from the database, and its changes, saved
 * at once (« Enregistré automatiquement », design spec 08). `onChange` lets
 * the Wardrobe show the piece as it now is.
 */
export function useGarmentSheet(garmentId: string, wardrobeId: string, onChange: () => void) {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<GarmentSheetData | null>(() => getGarmentSheet(db, garmentId));
  const [recent] = useState(() => recentSubtypes(db, wardrobeId, RECENT_TYPES));
  // A quarter turn is being written: a second tap waits for it.
  const [isRotating, setIsRotating] = useState(false);
  const isRotatingRef = useRef(false);
  // A cutout may end after the sheet has closed.
  const isOpen = useRef(true);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);

  const refresh = () => {
    if (isOpen.current) setSheet(getGarmentSheet(db, garmentId));
    onChange();
  };
  const at = () => ({ now: new Date() });

  return {
    sheet,
    recent,
    isRotating,
    /** « Pivoter la photo »: a quarter turn clockwise, saved at once. */
    rotatePhoto: async () => {
      const photos = sheet && photosToRotate(sheet);
      if (!photos || isRotatingRef.current) return;
      isRotatingRef.current = true;
      setIsRotating(true);
      try {
        const saved = await rotatePiecePhoto(photos, {
          // Short token: the photo folder already names the garment.
          turn: (current) => rotateGarmentPhotos(current, randomUUID().slice(0, 8)),
          save: (from, to) =>
            setGarmentPhotoPaths(db, garmentId, { from: asPaths(from), to: asPaths(to) }, at()),
          discard: deleteStoredPhotos,
        });
        // Deleted during the turn: the moves recreated its photo folder.
        if (!saved && getGarmentSheet(db, garmentId) === null) deleteGarmentPhotos(garmentId);
      } catch (error) {
        reportError(error);
      } finally {
        // Also after an error: a turn may be saved even if a cleanup failed.
        refresh();
        isRotatingRef.current = false;
        if (isOpen.current) setIsRotating(false);
      }
    },
    setFlags: (flags: GarmentFlags) => {
      setGarmentFlags(db, garmentId, flags, at());
      refresh();
    },
    setUsages: (usages: ReadonlySet<Usage>) => {
      setGarmentUsages(db, garmentId, [...usages], at());
      refresh();
    },
    setType: (subtype: SubtypeKey) => {
      // Refused when the piece went to the laundry meanwhile and the type is
      // shoes (fitsSlot): the sheet comes back unchanged and says why.
      if (!setGarmentType(db, garmentId, subtype, at())) {
        AccessibilityInfo.announceForAccessibility(t('wardrobe.sheet.typeRefused'));
      }
      refresh();
    },
    /** « Réessayer »: the cutout runs again in the background (SPEC §10.3). */
    retryCutout: () => {
      if (!sheet) return;
      retryCutout(db, garmentId, at());
      refresh();
      cutoutQueue.resume([{ garmentId, sourceUri: photoUri(sheet.photoOriginalPath) }]);
      void cutoutQueue.idle().then(refresh);
    },
  };
}
