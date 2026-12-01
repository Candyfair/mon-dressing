/**
 * @jest-environment node
 */
import { randomUUID } from 'node:crypto';

import { ensureDefaults } from '../bootstrap';
import { createTestDb } from '../testing/createTestDb';
import { getActiveWardrobe } from './wardrobes';
import { insertGarment } from './garmentLifecycle';
import {
  completeOnboarding,
  getSettings,
  onboardingNeeded,
  setAiringEnabled,
  setWardrobeBikeFilter,
  updateSettings,
} from './settings';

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

describe('onboarding', () => {
  const NOW = new Date('2026-12-01T08:00:00.000Z');

  function freshDb() {
    const { db } = createTestDb();
    ensureDefaults(db, { now: NOW, newId: randomUUID, timeZone: 'Europe/Paris' });
    return db;
  }

  it('shows on a fresh install, until it is finished', () => {
    const db = freshDb();
    expect(onboardingNeeded(db)).toBe(true);

    completeOnboarding(db, { now: NOW });
    expect(getSettings(db).onboardingCompletedAt).toEqual(NOW);
    expect(onboardingNeeded(db)).toBe(false);
  });

  it('never shows once there are garments', () => {
    const db = freshDb();
    insertGarment(
      db,
      {
        id: 'a',
        wardrobeId: getActiveWardrobe(db).id,
        subtype: 'tshirt',
        isFavorite: false,
        statementPiece: false,
        needsIroning: false,
        usages: [],
        photoOriginalPath: 'photos/a/original.jpg',
        cutout: { status: 'pending' },
      },
      { now: NOW },
    );
    expect(onboardingNeeded(db)).toBe(false);
  });
});
