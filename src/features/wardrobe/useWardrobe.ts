import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, AppState } from 'react-native';

import { db } from '../../db/client';
import { settleDrying } from '../../db/repositories/garmentLifecycle';
import { applyStatusAction } from '../../db/repositories/garmentStatus';
import { getSettings } from '../../db/repositories/settings';
import { loadWardrobeGarments, type WardrobeGarment } from '../../db/repositories/wardrobe';
import { getActiveWardrobe } from '../../db/repositories/wardrobes';
import { isActive, type StatusMenu, statusAction, statusMenu } from '../../domain/statusMenu';
import type { RadialMenuContent } from '../../ui/radialMenuContext';
import { offeredOption, statusAnnouncement, statusFanMenu } from '../shared/statusFan';
import {
  type Category,
  type Filter,
  FILTERS,
  type Filters,
  NO_FILTER,
  restingIndex,
  wardrobeView,
} from './wardrobeView';
import { keepIfSame } from '../shared/sameData';
import { useTabFocusEffect } from '../shared/tabFocus';

export type WardrobeLayout = 'carousel' | 'grid';

function load(wardrobeId: string) {
  // A piece dried meanwhile shows on the drying rack, as in the Laundry.
  settleDrying(db, { now: new Date(), newId: randomUUID });
  const { airingEnabled, dryingRackCountsAsStorage, wardrobeBikeFilter } = getSettings(db);
  return {
    pieces: loadWardrobeGarments(db, wardrobeId),
    settings: { airingEnabled, dryingRackCountsAsStorage, wardrobeBikeFilter },
  };
}

// The piece a category's carousel rests on, and its place in case it leaves.
interface Current {
  id: string;
  index: number;
}

/**
 * The Wardrobe tab (SPEC §9.5, design spec 05): its pieces read from the
 * database, the category, filters and layout kept in memory while the app
 * runs, and the statuses fan on each piece (SPEC §9.1, no advice).
 */
export function useWardrobe() {
  const { t } = useTranslation();
  const wardrobe = useMemo(() => getActiveWardrobe(db), []);
  const [data, setData] = useState(() => load(wardrobe.id));
  const [category, setCategory] = useState<Category>('tops');
  const [filters, setFilters] = useState<Filters>(NO_FILTER);
  const [layout, setLayout] = useState<WardrobeLayout>('carousel');
  const [current, setCurrent] = useState<Partial<Record<Category, Current>>>({});

  const reload = useCallback(
    () => setData((current) => keepIfSame(current, load(wardrobe.id))),
    [wardrobe.id],
  );
  // Pieces may have moved elsewhere (Today, the Laundry) or been added.
  useTabFocusEffect('wardrobe', reload);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);

  const { pieces, settings } = data;
  // « Vélo » shows with its setting only; switched off, it filters no more.
  const shownFilters = settings.wardrobeBikeFilter
    ? FILTERS
    : FILTERS.filter((filter) => filter !== 'bike');
  const filtersOn: Filters = settings.wardrobeBikeFilter
    ? filters
    : new Set([...filters].filter((filter) => filter !== 'bike'));
  const view = wardrobeView(pieces, category, filtersOn, settings);
  const shown = view.kind === 'pieces' ? view.pieces : [];

  const index = restingIndex(shown, current[category]);
  const setIndex = (next: number) => {
    const piece = shown[next];
    if (piece) setCurrent((all) => ({ ...all, [category]: { id: piece.id, index: next } }));
  };

  const toggleFilter = (filter: Filter) =>
    setFilters((on) => {
      const next = new Set(on);
      if (!next.delete(filter)) next.add(filter);
      return next;
    });

  const labelOf = useCallback(
    (piece: WardrobeGarment) => piece.name ?? t(`subtypes.${piece.subtype}`),
    [t],
  );

  const menuOf = (piece: WardrobeGarment): StatusMenu =>
    statusMenu(piece, { airingEnabled: settings.airingEnabled });

  /** The fan of a piece, as the radial menu draws it. */
  const menuFor = (piece: WardrobeGarment): RadialMenuContent =>
    statusFanMenu(piece, menuOf(piece), t);

  /** Writes the status chosen at once, then shows the pieces as they are. */
  const select = (piece: WardrobeGarment, actionId: string) => {
    const menu = menuOf(piece);
    const option = offeredOption(menu, actionId);
    if (option === undefined) return;
    const action = statusAction(piece, menu, option, 'wardrobe');
    if (action === null) return;
    const written = applyStatusAction(db, piece.id, action, {
      now: new Date(),
      newId: randomUUID,
    });
    reload();
    AccessibilityInfo.announceForAccessibility(
      written
        ? statusAnnouncement(labelOf(piece), option, isActive(piece, option), t)
        : t('statusFan.failed'),
    );
  };

  return {
    wardrobeId: wardrobe.id,
    settings,
    reload,
    view,
    category,
    setCategory,
    shownFilters,
    filters: filtersOn,
    toggleFilter,
    clearFilters: () => setFilters(NO_FILTER),
    layout,
    setLayout,
    index,
    setIndex,
    labelOf,
    menuFor,
    select,
  };
}
