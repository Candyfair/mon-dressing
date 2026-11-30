/**
 * @jest-environment node
 */
import { randomUUID } from 'node:crypto';

import { ensureDefaults } from '../bootstrap';
import { createTestDb } from '../testing/createTestDb';
import { getSettings, setAiringEnabled, setWardrobeBikeFilter, updateSettings } from './settings';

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

describe('updateSettings', () => {
  it('saves the settings given and keeps the others', () => {
    const { db } = createTestDb();
    ensureDefaults(db, { now: new Date(), newId: randomUUID, timeZone: 'Europe/Paris' });

    updateSettings(db, { rotationPace: 'short', outfitReadyTime: '06:45' });
    expect(getSettings(db)).toMatchObject({
      rotationPace: 'short',
      outfitReadyTime: '06:45',
      eveningSortTime: '20:00',
      dryingDelayHours: 24,
    });
  });

  it('does nothing with an empty patch', () => {
    const { db } = createTestDb();
    ensureDefaults(db, { now: new Date(), newId: randomUUID, timeZone: 'Europe/Paris' });
    expect(() => updateSettings(db, {})).not.toThrow();
  });
});
