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
} from '../../db/repositories/garmentSheet';
import type { SubtypeKey } from '../../domain/catalogue/subtypes';
import type { Usage } from '../../domain/types';
import { cutoutQueue } from '../add/cutout';
import { photoUri } from '../add/photos/photoStore';

// As many recent types as the burst type sheet.
const RECENT_TYPES = 3;

/**
 * The garment sheet's piece, read from the database, and its changes, saved
 * at once (« Enregistré automatiquement », design spec 08). `onChange` lets
 * the Wardrobe show the piece as it now is.
 */
export function useGarmentSheet(garmentId: string, wardrobeId: string, onChange: () => void) {
  const { t } = useTranslation();
  const [sheet, setSheet] = useState<GarmentSheetData | null>(() => getGarmentSheet(db, garmentId));
  const [recent] = useState(() => recentSubtypes(db, wardrobeId, RECENT_TYPES));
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
