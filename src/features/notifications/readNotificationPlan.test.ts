/**
 * @jest-environment node
 */
import { randomUUID } from 'node:crypto';

import { ensureDefaults } from '../../db/bootstrap';
import { insertGarment } from '../../db/repositories/garmentLifecycle';
import { finishSort, saveProbableOutfit, validateOutfit } from '../../db/repositories/outfits';
import { updateSettings } from '../../db/repositories/settings';
import { getActiveWardrobe } from '../../db/repositories/wardrobes';
import { createTestDb } from '../../db/testing/createTestDb';
import type { DayContext } from '../../domain/types';
import { readNotificationPlan } from './readNotificationPlan';

// Thursday 19 November 2026, 08:00 in Paris.
const T0 = new Date('2026-11-19T07:00:00.000Z');
const LATER = new Date('2026-11-19T07:05:00.000Z');
const DATE = '2026-11-19';
const CONTEXT: DayContext = { activity: 'office', commuteModes: ['bike'], occasion: 'everyday' };
const deps = (now: Date) => ({ now, newId: randomUUID });

function setup() {
  const { db } = createTestDb();
  ensureDefaults(db, { now: T0, newId: randomUUID, timeZone: 'Europe/Paris' });
  const wardrobeId = getActiveWardrobe(db).id;
  insertGarment(
    db,
    {
      id: 'tee',
      wardrobeId,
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
  updateSettings(db, { eveningSortNotification: true });
  return { db, day: { wardrobeId, date: DATE, context: CONTEXT } };
}

const kinds = (plan: ReturnType<typeof readNotificationPlan>) => plan.map(({ kind }) => kind);

describe('readNotificationPlan', () => {
  it('plans nothing on a fresh install: every notification is off', () => {
    const { db } = createTestDb();
    ensureDefaults(db, { now: T0, newId: randomUUID, timeZone: 'Europe/Paris' });
    expect(readNotificationPlan(db, T0)).toEqual([]);
  });

  it('reminds of the sort once today’s outfit is validated, until it is sorted', () => {
    const { db, day } = setup();
    expect(kinds(readNotificationPlan(db, LATER))).toEqual([]);

    validateOutfit(db, { ...day, selection: { top: 'tee' } }, deps(T0));
    expect(readNotificationPlan(db, LATER)).toEqual([
      {
        kind: 'eveningSort',
        id: `eveningSort:${DATE}`,
        // 20:00 in Paris.
        at: new Date('2026-11-19T19:00:00.000Z'),
      },
    ]);

    finishSort(db, { ...day, selection: { top: 'tee' }, choices: {} }, deps(LATER));
    expect(readNotificationPlan(db, LATER)).toEqual([]);
  });

  it('does not remind of a probable outfit', () => {
    const { db, day } = setup();
    saveProbableOutfit(db, { ...day, selection: { top: 'tee' } }, deps(T0));
    expect(readNotificationPlan(db, LATER)).toEqual([]);
  });
});
