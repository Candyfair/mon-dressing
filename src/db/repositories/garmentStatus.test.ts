/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import { garments, wardrobes } from '../schema';
import { createTestDb, type TestDb } from '../testing/createTestDb';
import { insertGarment } from './garmentLifecycle';
import { applyStatusAction } from './garmentStatus';

const T0 = new Date('2026-11-29T08:00:00.000Z');
const deps = {
  now: T0,
  newId: (() => {
    let n = 0;
    return () => `e${(n += 1)}`;
  })(),
};

function seed(db: TestDb) {
  db.insert(wardrobes)
    .values({ id: 'w', name: 'w', kind: 'main', timeZone: 'Europe/Paris', createdAt: T0 })
    .run();
  insertGarment(
    db,
    {
      id: 'tee',
      wardrobeId: 'w',
      subtype: 'tshirt',
      isFavorite: false,
      statementPiece: false,
      needsIroning: false,
      usages: [],
      photoOriginalPath: 'photos/tee/original.jpg',
      cutout: { status: 'pending' },
    },
    { now: T0 },
  );
}

const row = (db: TestDb) => db.select().from(garments).where(eq(garments.id, 'tee')).get();

describe('applyStatusAction', () => {
  it('marks a favourite', () => {
    const { db } = createTestDb();
    seed(db);
    expect(applyStatusAction(db, 'tee', { type: 'favorite', isFavorite: true }, deps)).toBe(true);
    expect(row(db)?.isFavorite).toBe(true);
  });

  it('sets a status through the lifecycle', () => {
    const { db } = createTestDb();
    seed(db);
    const dirty = {
      type: 'lifecycle',
      command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' },
    } as const;
    expect(applyStatusAction(db, 'tee', dirty, deps)).toBe(true);
    expect(row(db)?.location).toBe('dirty');
  });

  it('says when the lifecycle refuses', () => {
    const { db } = createTestDb();
    seed(db);
    const clear = {
      type: 'lifecycle',
      command: { type: 'clearStatus', status: 'dirty', source: 'wardrobe' },
    } as const;
    expect(applyStatusAction(db, 'tee', clear, deps)).toBe(false);
  });
});
