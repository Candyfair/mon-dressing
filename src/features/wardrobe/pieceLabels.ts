import type { TFunction } from 'i18next';

import type { WardrobeGarment } from '../../db/repositories/wardrobe';
import { statusesOf } from './wardrobeView';

/** What OutfitPiece draws of a Wardrobe piece. */
export function pieceLook(piece: WardrobeGarment, label: string) {
  const { photoPath, location, statementPiece } = piece;
  return { photo: photoPath, label, location, statementPiece };
}

const statusWords = (piece: WardrobeGarment, t: TFunction) =>
  statusesOf(piece).map((status) => t(`statusFan.set.${status}`));

/**
 * The carousel's current piece, as design spec 05 names it: « T-shirt rayé,
 * pièce forte, porté 1 fois, favori, sur le balcon ».
 */
export function carouselDetails(piece: WardrobeGarment, label: string, t: TFunction): string {
  return [
    label,
    ...(piece.statementPiece ? [t('wardrobe.details.statementPiece')] : []),
    ...(piece.wearCount > 0 ? [t('wardrobe.details.worn', { count: piece.wearCount })] : []),
    ...statusWords(piece, t),
  ].join(', ');
}

/**
 * A grid tile, as design spec 05 names it (T2): statuses before the
 * statement piece, no wear count (« T-shirt rayé, favori, pièce forte »).
 */
export function tileLabel(piece: WardrobeGarment, label: string, t: TFunction): string {
  return [
    label,
    ...statusWords(piece, t),
    ...(piece.statementPiece ? [t('wardrobe.details.statementPiece')] : []),
  ].join(', ');
}
