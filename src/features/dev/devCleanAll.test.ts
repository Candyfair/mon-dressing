/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { applyLifecycle, insertGarment } from '../../db/repositories/garmentLifecycle';
import { garmentEvents, garments, wardrobes } from '../../db/schema';
import { createTestDb, type TestDb } from '../../db/testing/createTestDb';
import { devCleanAll } from './devCleanAll';

const T0 = new Date('2026-11-28T08:00:00.000Z');
let ids = 0;
const deps = (now: Date) => ({ now, newId: () => `id-${++ids}` });

function seed(db: TestDb) {
  db.insert(wardrobes)
    .values({ id: 'w', name: 'Principale', kind: 'main', timeZone: 'Europe/Paris', createdAt: T0 })
    .run();
  for (const id of ['dirty', 'ironed', 'stored']) {
    insertGarment(
      db,
      {
        id,
        wardrobeId: 'w',
        subtype: 'tshirt',
        isFavorite: false,
        statementPiece: false,
        needsIroning: false,
        usages: [],
        photoOriginalPath: `photos/${id}/original.jpg`,
        cutout: { status: 'pending' },
      },
      { now: T0 },
    );
  }
  const set = (garmentId: string, status: 'dirty' | 'toIron') =>
    applyLifecycle(
      db,
      [{ garmentId, command: { type: 'setStatus', status, source: 'today' } }],
      deps(T0),
    );
  set('dirty', 'dirty');
  set('ironed', 'toIron');
}

describe('devCleanAll', () => {
  it('puts every garment back, nothing to iron, through the lifecycle', () => {
    const { db } = createTestDb();
    seed(db);
    const before = db.select().from(garmentEvents).all().length;
    expect(devCleanAll(db, 'w', deps(new Date('2026-11-28T09:00:00.000Z')))).toBe(true);
    const rows = db.select().from(garments).where(eq(garments.wardrobeId, 'w')).all();
    expect(
      rows.map(({ id, location, toIron, wearCount }) => ({ id, location, toIron, wearCount })),
    ).toEqual([
      { id: 'dirty', location: 'stored', toIron: false, wearCount: 0 },
      { id: 'ironed', location: 'stored', toIron: false, wearCount: 0 },
      { id: 'stored', location: 'stored', toIron: false, wearCount: 0 },
    ]);
    // One event per status released; none for the piece already stored.
    expect(db.select().from(garmentEvents).all().length).toBe(before + 2);
  });
});
