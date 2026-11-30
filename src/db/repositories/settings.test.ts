/**
 * @jest-environment node
 */
import { randomUUID } from 'node:crypto';

import { ensureDefaults } from '../bootstrap';
import { createTestDb } from '../testing/createTestDb';
import { getSettings, setAiringEnabled, setWardrobeBikeFilter } from './settings';

describe('setAiringEnabled', () => {
  it('records the answer to « Aérer plutôt que laver ? », not asked until then', () => {
    const { db } = createTestDb();
    ensureDefaults(db, { now: new Date(), newId: randomUUID, timeZone: 'Europe/Paris' });
    expect(getSettings(db).airingEnabled).toBeNull();

    setAiringEnabled(db, false);
    expect(getSettings(db).airingEnabled).toBe(false);
    setAiringEnabled(db, true);
    expect(getSettings(db).airingEnabled).toBe(true);
  });
});

describe('setWardrobeBikeFilter', () => {
  it('shows the « Vélo » filter once switched on, hidden by default', () => {
    const { db } = createTestDb();
    ensureDefaults(db, { now: new Date(), newId: randomUUID, timeZone: 'Europe/Paris' });
    expect(getSettings(db).wardrobeBikeFilter).toBe(false);

    setWardrobeBikeFilter(db, true);
    expect(getSettings(db).wardrobeBikeFilter).toBe(true);
    setWardrobeBikeFilter(db, false);
    expect(getSettings(db).wardrobeBikeFilter).toBe(false);
  });
});
