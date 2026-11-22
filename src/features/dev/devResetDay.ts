import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'expo-crypto';

import { db } from '../../db/client';
import {
  applyLifecycle,
  type LifecycleOperation,
  unwearCommand,
} from '../../db/repositories/garmentLifecycle';
import { selectionOf } from '../../db/repositories/outfits';
import { garments, outfits } from '../../db/schema';
import type { LocalDate } from '../../domain/time';
import { SLOTS } from '../../domain/types';

/**
 * Development only: starts the day again, to validate and sort it once more
 * on the test wardrobe. Through the lifecycle, the day's sorted pieces go
 * back to the wardrobe and its wears are taken back; then the day's outfits
 * are removed (the history keeps its events).
 */
export function devResetDay(wardrobeId: string, date: LocalDate): void {
  const now = new Date();
  const dayOutfits = db
    .select()
    .from(outfits)
    .where(and(eq(outfits.wardrobeId, wardrobeId), eq(outfits.date, date)))
    .all();
  for (const outfit of dayOutfits) {
    const selection = selectionOf(db, outfit.id);
    const operations = SLOTS.flatMap((slot): LifecycleOperation[] => {
      const garmentId = selection[slot];
      if (garmentId === undefined) return [];
      const garment = db.select().from(garments).where(eq(garments.id, garmentId)).get();
      if (!garment) return [];
      const back: LifecycleOperation[] =
        outfit.sortedAt !== null && garment.location !== 'stored'
          ? [{ garmentId, command: { type: 'clearStatus', status: garment.location } }]
          : [];
      const unworn: LifecycleOperation[] =
        outfit.validatedAt !== null
          ? [{ garmentId, command: unwearCommand(db, garmentId, outfit.id, 'today') }]
          : [];
      return [...back, ...unworn];
    });
    applyLifecycle(db, operations, { now, newId: randomUUID });
  }
  db.delete(outfits)
    .where(and(eq(outfits.wardrobeId, wardrobeId), eq(outfits.date, date)))
    .run();
}
