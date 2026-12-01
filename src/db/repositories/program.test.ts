/**
 * @jest-environment node
 */
import { dayOverrides, weeklyProgram } from '../schema';
import { createTestDb } from '../testing/createTestDb';
import {
  clearDayOverride,
  dayProgram,
  getWeeklyProgram,
  setDayOverride,
  setWeekdayActivity,
} from './program';

// 2026-11-17 is a Tuesday (ISO weekday 2).
const TUESDAY = '2026-11-17';

describe('dayProgram', () => {
  it('has nothing before the weekly program is set', () => {
    const { db } = createTestDb();
    expect(dayProgram(db, TUESDAY)).toEqual({ weekdayActivity: null, override: null });
  });

  it("reads the weekday's activity and the date's override", () => {
    const { db } = createTestDb();
    db.insert(weeklyProgram)
      .values([
        { weekday: 1, activity: 'remote' },
        { weekday: 2, activity: 'office' },
      ])
      .run();
    db.insert(dayOverrides)
      .values({ date: TUESDAY, activity: null, commuteModes: ['bike'], occasion: 'festive' })
      .run();
    expect(dayProgram(db, TUESDAY)).toEqual({
      weekdayActivity: 'office',
      override: { activity: null, commuteModes: ['bike'], occasion: 'festive' },
    });
    expect(dayProgram(db, '2026-11-18').override).toBeNull();
  });
});

describe('weekly program', () => {
  it('is empty before onboarding, then keeps one activity per weekday', () => {
    const { db } = createTestDb();
    expect(getWeeklyProgram(db)).toEqual({
      1: null,
      2: null,
      3: null,
      4: null,
      5: null,
      6: null,
      7: null,
    });

    setWeekdayActivity(db, 1, 'office');
    setWeekdayActivity(db, 2, 'office');
    setWeekdayActivity(db, 2, 'remote');
    expect(getWeeklyProgram(db)).toMatchObject({ 1: 'office', 2: 'remote', 3: null });
    expect(dayProgram(db, TUESDAY).weekdayActivity).toBe('remote');
  });
});

describe('day override', () => {
  it('keeps each field changed for the date only, then goes back to the week', () => {
    const { db } = createTestDb();
    setDayOverride(db, TUESDAY, { activity: 'remote' });
    setDayOverride(db, TUESDAY, { commuteModes: ['bike'] });
    setDayOverride(db, TUESDAY, { occasion: 'festive' });
    expect(dayProgram(db, TUESDAY).override).toEqual({
      activity: 'remote',
      commuteModes: ['bike'],
      occasion: 'festive',
    });
    expect(dayProgram(db, '2026-11-18').override).toBeNull();

    clearDayOverride(db, TUESDAY);
    expect(dayProgram(db, TUESDAY).override).toBeNull();
  });

  it('writes nothing for an empty change, fields left undefined too', () => {
    const { db } = createTestDb();
    setDayOverride(db, TUESDAY, {});
    setDayOverride(db, TUESDAY, { activity: undefined });
    expect(dayProgram(db, TUESDAY).override).toBeNull();
  });
});
