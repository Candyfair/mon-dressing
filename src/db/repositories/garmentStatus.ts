// A status chosen in a statuses fan (SPEC §9.1): the Wardrobe's long press
// and Today's day fan. The favourite mark is a plain column; the others go
// through the lifecycle's single writer.
import type { StatusAction } from '../../domain/statusMenu';
import type { SyncDatabase } from '../types';
import { applyLifecycle } from './garmentLifecycle';
import { setFavorite } from './garments';

/** Writes the status chosen. False when nothing was written (refused or failed). */
export function applyStatusAction(
  db: SyncDatabase,
  garmentId: string,
  action: StatusAction,
  deps: { now: Date; newId: () => string },
): boolean {
  try {
    if (action.type === 'favorite') {
      setFavorite(db, garmentId, action.isFavorite, deps);
      return true;
    }
    return applyLifecycle(db, [{ garmentId, command: action.command }], deps).ok;
  } catch {
    return false;
  }
}
