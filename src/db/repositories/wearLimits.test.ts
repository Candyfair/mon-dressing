/**
 * @jest-environment node
 */
import { randomUUID } from 'node:crypto';

import { ensureDefaults } from '../bootstrap';
import { createTestDb } from '../testing/createTestDb';
import { getWearLimits, resetWearLimits, setWearLimit } from './wearLimits';

function readyDb() {
  const { db } = createTestDb();
  ensureDefaults(db, { now: new Date(), newId: randomUUID, timeZone: 'Europe/Paris' });
  return db;
}

describe('wear limits', () => {
  it('start from the catalogue, shoes having none', () => {
    const limits = getWearLimits(readyDb());
    expect(limits).toMatchObject({ tshirt: 4, jeans: 15, coat: 30 });
    expect(limits.sneakers).toBeUndefined();
  });

  it('change one type, then all go back to their starting values', () => {
    const db = readyDb();
    setWearLimit(db, 'jeans', 20);
    setWearLimit(db, 'tshirt', 2);
    expect(getWearLimits(db)).toMatchObject({ jeans: 20, tshirt: 2, skirt: 4 });

    resetWearLimits(db);
    expect(getWearLimits(db)).toMatchObject({ jeans: 15, tshirt: 4 });
  });
});
