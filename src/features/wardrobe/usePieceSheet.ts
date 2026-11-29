import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo } from 'react-native';

import { db } from '../../db/client';
import { deleteGarment, type GarmentSheetData } from '../../db/repositories/garmentSheet';
import type { WardrobeGarment } from '../../db/repositories/wardrobe';
import { type FocusTarget, moveAccessibilityFocus } from '../../ui/accessibilityFocus';
import { deleteGarmentPhotos } from '../add/photos/photoStore';

/**
 * Which piece's sheet is open on the Wardrobe, and its deletion (design spec
 * 08): the sheet closes, a popup asks, « Supprimer » deletes the piece for
 * good. Closing gives the focus back to the piece on the Wardrobe.
 */
export function usePieceSheet(reload: () => void) {
  const { t } = useTranslation();
  const [openId, setOpenId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<GarmentSheetData | null>(null);
  // The piece the focus goes back to, once the sheet or popup is gone: a
  // screen reader ignores a view still covered by a modal.
  const returnFocusTo = useRef<string | null>(null);
  const targets = useRef(new Map<string, FocusTarget>());

  useEffect(() => {
    if (!returnFocusTo.current || openId || deleting) return;
    moveAccessibilityFocus(targets.current.get(returnFocusTo.current));
    returnFocusTo.current = null;
  }, [openId, deleting]);

  const focusRef = (piece: WardrobeGarment) => (node: FocusTarget | null) => {
    if (node) targets.current.set(piece.id, node);
    else targets.current.delete(piece.id);
  };

  return {
    openId,
    deleting,
    focusRef,
    open: (piece: WardrobeGarment) => setOpenId(piece.id),
    close: () => {
      setOpenId(null);
      returnFocusTo.current = openId;
    },
    askDelete: (piece: GarmentSheetData) => {
      setOpenId(null);
      setDeleting(piece);
    },
    keep: () => {
      setDeleting(null);
      returnFocusTo.current = deleting?.id ?? null;
    },
    confirmDelete: () => {
      if (!deleting) return;
      setDeleting(null);
      try {
        deleteGarment(db, deleting.id);
      } catch (error) {
        console.warn('Garment deletion failed', error);
        AccessibilityInfo.announceForAccessibility(t('wardrobe.delete.failed'));
        return;
      }
      try {
        deleteGarmentPhotos(deleting.id);
      } catch (error) {
        // The piece is gone: a photo left behind is only wasted space.
        console.warn('Garment photos not deleted', error);
      }
      reload();
      AccessibilityInfo.announceForAccessibility(t('wardrobe.delete.done'));
    },
  };
}
