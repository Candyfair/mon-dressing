/**
 * @jest-environment node
 */
import { garments, garmentUsages, wardrobes } from '../schema';
import { createTestDb } from '../testing/createTestDb';
import { loadWardrobeGarments } from './wardrobe';

const T0 = new Date('2026-11-29T08:00:00.000Z');
const at = (hours: number) => new Date(T0.getTime() + hours * 3_600_000);

describe('loadWardrobeGarments', () => {
  it('reads every piece of the wardrobe in the order they were added', () => {
    const { db } = createTestDb();
    for (const id of ['w', 'other']) {
      db.insert(wardrobes)
        .values({ id, name: id, kind: 'main', timeZone: 'Europe/Paris', createdAt: T0 })
        .run();
    }
    // Direct inserts are allowed in tests (scripts/check-lifecycle-writes.js).
    const rows = [
      { id: 'second', added: 2, location: 'dirty', wardrobeId: 'w' },
      { id: 'first', added: 1, location: 'stored', wardrobeId: 'w' },
      { id: 'third', added: 3, location: 'airing', wardrobeId: 'w' },
      { id: 'elsewhere', added: 0, location: 'stored', wardrobeId: 'other' },
    ] as const;
    for (const row of rows) {
      db.insert(garments)
        .values({
          id: row.id,
          wardrobeId: row.wardrobeId,
          slot: 'top',
          subtype: 'shirt',
          location: row.location,
          locationSince: T0,
          photoOriginalPath: `photos/${row.id}/original.jpg`,
          photoCutoutPath: row.id === 'third' ? 'photos/third/cutout.png' : null,
          createdAt: at(row.added),
          updatedAt: at(row.added),
        })
        .run();
    }
    db.insert(garmentUsages)
      .values([
        { garmentId: 'second', usage: 'activity.sport' },
        { garmentId: 'second', usage: 'commute.bike' },
        { garmentId: 'third', usage: 'commute.bike' },
        { garmentId: 'first', usage: 'activity.office' },
      ])
      .run();

    const pieces = loadWardrobeGarments(db, 'w');
    expect(pieces.map((piece) => piece.id)).toEqual(['first', 'second', 'third']);
    expect(pieces.map((piece) => piece.location)).toEqual(['stored', 'dirty', 'airing']);
    expect(pieces.map((piece) => piece.sport)).toEqual([false, true, false]);
    expect(pieces.map((piece) => piece.bike)).toEqual([false, true, true]);
    expect(pieces.map((piece) => piece.photoPath)).toEqual([
      'photos/first/original.jpg',
      'photos/second/original.jpg',
      'photos/third/cutout.png',
    ]);
  });

  it('reads nothing from an empty wardrobe', () => {
    const { db } = createTestDb();
    db.insert(wardrobes)
      .values({ id: 'w', name: 'w', kind: 'main', timeZone: 'Europe/Paris', createdAt: T0 })
      .run();
    expect(loadWardrobeGarments(db, 'w')).toEqual([]);
  });
});
