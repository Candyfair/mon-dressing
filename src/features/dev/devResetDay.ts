import { and, eq } from 'drizzle-orm';
import { randomUUID } from 'expo-crypto';

import { db } from '../../db/client';
import {
  applyLifecycleIn,
  type LifecycleOperation,
  unwearCommand,
} from '../../db/repositories/garmentLifecycle';
import { selectionOf } from '../../db/repositories/outfits';
import { garments, outfits } from '../../db/schema';
import type { LocalDate } from '../../domain/time';
import { SLOTS } from '../../domain/types';
import { devCleanAll } from './devCleanAll';

/**
 * Development only: starts the day again, to validate and sort it once more
 * on the test wardrobe. Through the lifecycle, the day's sorted pieces go
 * back to the wardrobe and its wears are taken back; then the day's outfits
 * are removed (the history keeps its events). All in one transaction: if the
 * lifecycle refuses a step, nothing changes.
 */
export function devResetDay(wardrobeId: string, date: LocalDate): void {
  const now = new Date();
  try {
    db.transaction((tx) => {
      const dayOutfits = tx
        .select()
        .from(outfits)
        .where(and(eq(outfits.wardrobeId, wardrobeId), eq(outfits.date, date)))
        .all();
      for (const outfit of dayOutfits) {
        const selection = selectionOf(tx, outfit.id);
        const operations = SLOTS.flatMap((slot): LifecycleOperation[] => {
          const garmentId = selection[slot];
          if (garmentId === undefined) return [];
          const garment = tx.select().from(garments).where(eq(garments.id, garmentId)).get();
          if (!garment) return [];
          const back: LifecycleOperation[] =
            outfit.sortedAt !== null && garment.location !== 'stored'
              ? [
                  {
                    garmentId,
                    command: { type: 'clearStatus', status: garment.location, source: 'wardrobe' },
                  },
                ]
              : [];
          const unworn: LifecycleOperation[] =
            outfit.validatedAt !== null
              ? [{ garmentId, command: unwearCommand(tx, garmentId, outfit.id, 'today') }]
              : [];
          return [...back, ...unworn];
        });
        const result = applyLifecycleIn(tx, operations, { now, newId: randomUUID });
        // Thrown inside the transaction: everything is rolled back.
        if (!result.ok) throw new Error(`devResetDay: ${result.reason}`, { cause: result });
      }
      tx.delete(outfits)
        .where(and(eq(outfits.wardrobeId, wardrobeId), eq(outfits.date, date)))
        .run();
    });
  } catch (error) {
    // A development tool: the day stays as it was, and the console says why.
    console.warn(error);
  }
}

/** Development only: `devCleanAll` on the app's database; false if refused. */
export function devCleanWardrobe(wardrobeId: string): boolean {
  const done = devCleanAll(db, wardrobeId, { now: new Date(), newId: randomUUID });
  if (!done) console.warn('devCleanWardrobe: the lifecycle refused a step');
  return done;
}
