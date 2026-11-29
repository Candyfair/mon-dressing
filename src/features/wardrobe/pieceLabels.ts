import type { TFunction } from 'i18next';

import { shownPhoto } from '../../db/repositories/garments';
import type { GarmentSheetData } from '../../db/repositories/garmentSheet';
import type { WardrobeGarment } from '../../db/repositories/wardrobe';
import type { SubtypeKey } from '../../domain/catalogue/subtypes';
import { statusesOf } from './wardrobeView';

/** What OutfitPiece draws of a Wardrobe piece. */
export function pieceLook(piece: WardrobeGarment, label: string) {
  const { photoPath, location, statementPiece } = piece;
  return { photo: photoPath, label, location, statementPiece };
}

/** What OutfitPiece draws of a piece on its sheet or its deletion popup. */
export function sheetLook(piece: GarmentSheetData, label: string) {
  const { location } = piece;
  return { photo: shownPhoto(piece), label, location, statementPiece: false };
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

// The grammatical gender of a type, set by the locale (« ce T-shirt »,
// « cette robe », « ces baskets »).
const GENDERS = ['masculine', 'feminine', 'plural'] as const;
type Gender = (typeof GENDERS)[number];
const isGender = (value: string): value is Gender => (GENDERS as readonly string[]).includes(value);

/** The deletion popup's question and consequence (design spec 08, AJ4). */
export function deletePrompt(subtype: SubtypeKey, t: TFunction): { title: string; text: string } {
  const gender = t(`wardrobe.delete.gender.${subtype}`);
  return {
    title: t(`wardrobe.delete.title.${subtype}`),
    text: t('wardrobe.delete.text', { context: isGender(gender) ? gender : 'masculine' }),
  };
}
