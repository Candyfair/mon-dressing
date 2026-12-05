/**
 * @jest-environment node
 */
import { eq } from 'drizzle-orm';

import type { SubtypeKey } from '../../domain/catalogue/subtypes';
import { garmentEvents, garments, garmentUsages, outfitItems, outfits, wardrobes } from '../schema';
import { createTestDb, type TestDb } from '../testing/createTestDb';
import { applyLifecycle, insertGarment } from './garmentLifecycle';
import {
  deleteGarment,
  getGarmentSheet,
  retryCutout,
  setGarmentFlags,
  setGarmentPhotoPaths,
  setGarmentType,
  setGarmentUsages,
} from './garmentSheet';

const T0 = new Date('2026-11-29T08:00:00.000Z');
const minutes = (n: number) => new Date(T0.getTime() + n * 60_000);
let ids = 0;
const deps = (now: Date) => ({ now, newId: () => `e${++ids}` });

function seed(subtype: SubtypeKey = 'tshirt') {
  const { db } = createTestDb();
  db.insert(wardrobes)
    .values({ id: 'w', name: 'Principale', kind: 'main', timeZone: 'Europe/Paris', createdAt: T0 })
    .run();
  insertGarment(
    db,
    {
      id: 'a',
      wardrobeId: 'w',
      subtype,
      isFavorite: false,
      statementPiece: false,
      needsIroning: true,
      usages: ['weather.hot'],
      photoOriginalPath: 'photos/a/original.jpg',
      cutout: { status: 'failed' },
    },
    { now: T0 },
  );
  return db;
}

const row = (db: TestDb) => db.select().from(garments).where(eq(garments.id, 'a')).get();

describe('getGarmentSheet', () => {
  it('reads what the sheet shows', () => {
    const db = seed();
    expect(getGarmentSheet(db, 'a')).toEqual({
      id: 'a',
      name: null,
      subtype: 'tshirt',
      slot: 'top',
      wearCount: 0,
      location: 'stored',
      toIron: false,
      isFavorite: false,
      statementPiece: false,
      needsIroning: true,
      photoOriginalPath: 'photos/a/original.jpg',
      photoCutoutPath: null,
      cutoutStatus: 'failed',
      useCutout: true,
      usages: ['weather.hot'],
    });
  });

  it('says when the garment is gone', () => {
    expect(getGarmentSheet(seed(), 'missing')).toBeNull();
  });
});

describe('setGarmentFlags', () => {
  it('changes only the flags given', () => {
    const db = seed();
    setGarmentFlags(db, 'a', { isFavorite: true, useCutout: false }, { now: minutes(1) });
    expect(row(db)).toMatchObject({
      isFavorite: true,
      useCutout: false,
      statementPiece: false,
      needsIroning: true,
      updatedAt: minutes(1),
    });
  });

  it('never marks shoes to be ironed', () => {
    const db = seed('sneakers');
    setGarmentFlags(db, 'a', { needsIroning: true }, { now: minutes(1) });
    expect(row(db)?.needsIroning).toBe(false);
  });
});

describe('setGarmentUsages', () => {
  it('replaces the usages, none meaning every case', () => {
    const db = seed();
    setGarmentUsages(db, 'a', ['weather.cold', 'activity.remote'], { now: minutes(1) });
    expect(getGarmentSheet(db, 'a')?.usages).toEqual(
      expect.arrayContaining(['weather.cold', 'activity.remote']),
    );
    setGarmentUsages(db, 'a', [], { now: minutes(2) });
    expect(getGarmentSheet(db, 'a')?.usages).toEqual([]);
    expect(row(db)?.updatedAt).toEqual(minutes(2));
  });
});

describe('setGarmentType', () => {
  it('changes the slot with the type', () => {
    const db = seed();
    expect(setGarmentType(db, 'a', 'dress', { now: minutes(1) })).toBe(true);
    expect(row(db)).toMatchObject({ subtype: 'dress', slot: 'onePiece', needsIroning: true });
  });

  it('never irons shoes', () => {
    const db = seed();
    expect(setGarmentType(db, 'a', 'sneakers', { now: minutes(1) })).toBe(true);
    expect(row(db)).toMatchObject({ slot: 'shoes', needsIroning: false });
  });

  it('keeps a piece in the laundry out of the shoes', () => {
    const db = seed();
    applyLifecycle(
      db,
      [{ garmentId: 'a', command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' } }],
      deps(minutes(1)),
    );
    expect(setGarmentType(db, 'a', 'sneakers', { now: minutes(2) })).toBe(false);
    expect(row(db)).toMatchObject({ subtype: 'tshirt', slot: 'top' });
  });
});

describe('retryCutout', () => {
  it('puts the cutout back in the queue', () => {
    const db = seed();
    retryCutout(db, 'a', { now: minutes(1) });
    expect(row(db)).toMatchObject({ cutoutStatus: 'pending', photoCutoutPath: null });
  });
});

describe('deleteGarment', () => {
  it('takes its usages and history with it, past outfits keep the slot', () => {
    const db = seed();
    applyLifecycle(
      db,
      [{ garmentId: 'a', command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' } }],
      deps(minutes(1)),
    );
    db.insert(outfits)
      .values({
        id: 'o',
        wardrobeId: 'w',
        date: '2026-11-28',
        status: 'validated',
        activity: 'office',
        commuteModes: [],
        occasion: 'everyday',
        createdAt: T0,
      })
      .run();
    db.insert(outfitItems).values({ outfitId: 'o', slot: 'top', garmentId: 'a' }).run();

    deleteGarment(db, 'a');

    expect(row(db)).toBeUndefined();
    expect(db.select().from(garmentUsages).all()).toEqual([]);
    expect(db.select().from(garmentEvents).all()).toEqual([]);
    expect(db.select().from(outfitItems).all()).toEqual([
      { outfitId: 'o', slot: 'top', garmentId: null },
    ]);
  });
});

describe('setGarmentPhotoPaths', () => {
  const from = { photoOriginalPath: 'photos/a/original.jpg', photoCutoutPath: null };
  const to = { photoOriginalPath: 'photos/a/original-x.jpg', photoCutoutPath: null };

  it('saves the turned photos', () => {
    const db = seed();
    expect(setGarmentPhotoPaths(db, 'a', { from, to }, { now: minutes(1) })).toBe(true);
    expect(row(db)).toMatchObject({ ...to, updatedAt: minutes(1) });
  });

  it('keeps the photos when a cutout started during the turn', () => {
    const db = seed();
    retryCutout(db, 'a', { now: minutes(1) });
    expect(setGarmentPhotoPaths(db, 'a', { from, to }, { now: minutes(2) })).toBe(false);
    expect(row(db)?.photoOriginalPath).toBe(from.photoOriginalPath);
  });

  it('keeps the photos when they changed during the turn', () => {
    const db = seed();
    const other = { photoOriginalPath: 'photos/a/original-y.jpg', photoCutoutPath: null };
    expect(setGarmentPhotoPaths(db, 'a', { from: other, to }, { now: minutes(1) })).toBe(false);
    expect(row(db)?.photoOriginalPath).toBe(from.photoOriginalPath);
  });

  it('writes nothing once the piece is deleted', () => {
    const db = seed();
    deleteGarment(db, 'a');
    expect(setGarmentPhotoPaths(db, 'a', { from, to }, { now: minutes(1) })).toBe(false);
  });
});
