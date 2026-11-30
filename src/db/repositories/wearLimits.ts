import { eq } from 'drizzle-orm';

import { defaultWearLimits, type SubtypeKey } from '../../domain/catalogue/subtypes';
import { wearLimits } from '../schema';
import type { SyncDatabase } from '../types';

export type WearLimits = Partial<Record<SubtypeKey, number>>;

/** « Ports avant lavage »: the wear limit of each type that goes to the laundry. */
export function getWearLimits(db: SyncDatabase): WearLimits {
  return Object.fromEntries(
    db
      .select()
      .from(wearLimits)
      .all()
      .map(({ subtype, maxWears }) => [subtype, maxWears]),
  );
}

/** Sets one type's limit; the table refuses less than one wear. */
export function setWearLimit(db: SyncDatabase, subtype: SubtypeKey, maxWears: number): void {
  db.update(wearLimits).set({ maxWears }).where(eq(wearLimits.subtype, subtype)).run();
}

/** « Revenir aux valeurs de départ »: every type back to its catalogue value. */
export function resetWearLimits(db: SyncDatabase): void {
  db.transaction((tx) => {
    for (const { subtype, maxWears } of defaultWearLimits()) {
      tx.update(wearLimits).set({ maxWears }).where(eq(wearLimits.subtype, subtype)).run();
    }
  });
}
