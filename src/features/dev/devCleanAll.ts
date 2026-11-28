import { eq } from 'drizzle-orm';

import { applyLifecycle, type LifecycleOperation } from '../../db/repositories/garmentLifecycle';
import { garments } from '../../db/schema';
import type { SyncDatabase } from '../../db/types';
import type { WardrobeStatus } from '../../domain/lifecycle';

/**
 * Development only, until the Laundry exists (S8): every garment of the
 * wardrobe back in the wardrobe, nothing left to iron. Through the lifecycle,
 * so the history keeps its events; no wear is counted or taken back. All or
 * nothing: false when the lifecycle refused a step.
 */
export function devCleanAll(
  db: SyncDatabase,
  wardrobeId: string,
  deps: { now: Date; newId: () => string },
): boolean {
  const rows = db.select().from(garments).where(eq(garments.wardrobeId, wardrobeId)).all();
  const release = (garmentId: string, status: WardrobeStatus): LifecycleOperation => ({
    garmentId,
    command: { type: 'clearStatus', status, source: 'wardrobe' },
  });
  const operations = rows.flatMap((garment) => [
    ...(garment.location === 'stored' ? [] : [release(garment.id, garment.location)]),
    ...(garment.toIron ? [release(garment.id, 'toIron')] : []),
  ]);
  return applyLifecycle(db, operations, deps).ok;
}
