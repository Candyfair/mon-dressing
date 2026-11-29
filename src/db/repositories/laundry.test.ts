/**
 * @jest-environment node
 */
import { garments, wardrobes } from '../schema';
import { createTestDb } from '../testing/createTestDb';
import { loadLaundryGarments } from './laundry';

const T0 = new Date('2026-11-29T08:00:00.000Z');
const at = (hours: number) => new Date(T0.getTime() + hours * 3_600_000);

describe('loadLaundryGarments', () => {
  it('reads the pieces in the cycle or to iron, of the wardrobe, oldest move first', () => {
    const { db } = createTestDb();
    for (const id of ['w', 'other']) {
      db.insert(wardrobes)
        .values({ id, name: id, kind: 'main', timeZone: 'Europe/Paris', createdAt: T0 })
        .run();
    }
    // Direct inserts are allowed in tests (scripts/check-lifecycle-writes.js).
    const rows = [
      { id: 'rack', location: 'onDryingRack', since: 3, toIron: false, wardrobeId: 'w' },
      { id: 'dirty', location: 'dirty', since: 1, toIron: false, wardrobeId: 'w' },
      { id: 'basket', location: 'stored', since: 2, toIron: true, wardrobeId: 'w' },
      { id: 'clean', location: 'stored', since: 0, toIron: false, wardrobeId: 'w' },
      { id: 'aired', location: 'airing', since: 0, toIron: false, wardrobeId: 'w' },
      { id: 'elsewhere', location: 'dirty', since: 0, toIron: false, wardrobeId: 'other' },
    ] as const;
    for (const row of rows) {
      db.insert(garments)
        .values({
          id: row.id,
          wardrobeId: row.wardrobeId,
          slot: 'top',
          subtype: 'shirt',
          location: row.location,
          locationSince: at(row.since),
          toIron: row.toIron,
          photoOriginalPath: `photos/${row.id}/original.jpg`,
          photoCutoutPath: row.id === 'rack' ? 'photos/rack/cutout.png' : null,
          createdAt: T0,
          updatedAt: T0,
        })
        .run();
    }

    const pieces = loadLaundryGarments(db, 'w');
    expect(pieces.map((piece) => piece.id)).toEqual(['dirty', 'basket', 'rack']);
    expect(pieces.map((piece) => piece.photoPath)).toEqual([
      'photos/dirty/original.jpg',
      'photos/basket/original.jpg',
      'photos/rack/cutout.png',
    ]);
  });
});
