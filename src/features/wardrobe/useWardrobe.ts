import { randomUUID } from 'expo-crypto';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AccessibilityInfo, AppState } from 'react-native';

import { db } from '../../db/client';
import { applyLifecycle, settleDrying } from '../../db/repositories/garmentLifecycle';
import { setFavorite } from '../../db/repositories/garments';
import { getSettings } from '../../db/repositories/settings';
import { loadWardrobeGarments, type WardrobeGarment } from '../../db/repositories/wardrobe';
import { getActiveWardrobe } from '../../db/repositories/wardrobes';
import { isActive, type StatusMenu, statusAction, statusMenu } from '../../domain/statusMenu';
import type { RadialAction, RadialRecommendation } from '../../ui/radialMenuContext';
import { offeredOption, statusAnnouncement, statusFanMenu } from './statusFan';
import { type Category, type Filter, type Filters, NO_FILTER, wardrobeView } from './wardrobeView';

export type WardrobeLayout = 'carousel' | 'grid';

function load(wardrobeId: string) {
  // A piece dried meanwhile shows on the drying rack, as in the Laundry.
  settleDrying(db, { now: new Date(), newId: randomUUID });
  const { airingEnabled, dryingRackCountsAsStorage } = getSettings(db);
  return {
    pieces: loadWardrobeGarments(db, wardrobeId),
    settings: { airingEnabled, dryingRackCountsAsStorage },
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

  const reload = useCallback(() => setData(load(wardrobe.id)), [wardrobe.id]);
  // Pieces may have moved elsewhere (Today, the Laundry) or been added.
  useFocusEffect(reload);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload]);

  const { pieces, settings } = data;
  const view = wardrobeView(pieces, category, filters, settings);
  const shown = view.kind === 'pieces' ? view.pieces : [];

  // The piece the carousel rests on; one that left (filtered out, say) gives
  // its place to the next one.
  const resting = current[category];
  const found = resting ? shown.findIndex((piece) => piece.id === resting.id) : -1;
  const index = found >= 0 ? found : Math.max(0, Math.min(resting?.index ?? 0, shown.length - 1));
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

  const byId = useMemo(() => new Map(pieces.map((piece) => [piece.id, piece])), [pieces]);
  const labelOf = useCallback(
    (piece: WardrobeGarment) => piece.name ?? t(`subtypes.${piece.subtype}`),
    [t],
  );

  const menuOf = (piece: WardrobeGarment): StatusMenu =>
    statusMenu(piece, { airingEnabled: settings.airingEnabled });

  /** The fan of a piece, as the radial menu draws it. */
  const menuFor = (
    id: string,
  ): { actions: readonly RadialAction[]; recommendation?: RadialRecommendation } | null => {
    const piece = byId.get(id);
    return piece ? statusFanMenu(piece, menuOf(piece), t) : null;
  };

  /** Writes the status chosen at once, then shows the pieces as they are. */
  const select = (id: string, actionId: string) => {
    const piece = byId.get(id);
    if (!piece) return;
    const menu = menuOf(piece);
    const option = offeredOption(menu, actionId);
    if (option === undefined) return;
    const action = statusAction(piece, menu, option, 'wardrobe');
    if (action === null) return;
    const now = new Date();
    let written: boolean;
    try {
      if (action.type === 'favorite') {
        setFavorite(db, id, action.isFavorite, { now });
        written = true;
      } else {
        written = applyLifecycle(db, [{ garmentId: id, command: action.command }], {
          now,
          newId: randomUUID,
        }).ok;
      }
    } catch {
      written = false;
    }
    reload();
    AccessibilityInfo.announceForAccessibility(
      written
        ? statusAnnouncement(labelOf(piece), option, isActive(piece, option), t)
        : t('statusFan.failed'),
    );
  };

  return {
    view,
    category,
    setCategory,
    filters,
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
