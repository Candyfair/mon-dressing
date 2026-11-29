import { useRef, useState } from 'react';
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
  const targets = useRef(new Map<string, FocusTarget>());

  const focusRef = (piece: WardrobeGarment) => (node: FocusTarget | null) => {
    if (node) targets.current.set(piece.id, node);
    else targets.current.delete(piece.id);
  };
  const focusBack = (id: string) => moveAccessibilityFocus(targets.current.get(id));

  return {
    openId,
    deleting,
    focusRef,
    open: (piece: WardrobeGarment) => setOpenId(piece.id),
    close: () => {
      setOpenId(null);
      if (openId) focusBack(openId);
    },
    askDelete: (piece: GarmentSheetData) => {
      setOpenId(null);
      setDeleting(piece);
    },
    keep: () => {
      setDeleting(null);
      if (deleting) focusBack(deleting.id);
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
