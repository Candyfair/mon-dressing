import { MORNING_DAYS_AHEAD, type NotificationPlanInput, planNotifications } from './index';

const PARIS = 'Europe/Paris';

// Tuesday 1 December 2026, 10:00 in Paris (UTC+1).
const NOW = new Date('2026-12-01T09:00:00Z');

function input(overrides: Partial<NotificationPlanInput> = {}): NotificationPlanInput {
  return {
    now: NOW,
    timeZone: PARIS,
    settings: {
      morningNotification: true,
      eveningSortNotification: true,
      laundryDryNotification: true,
      outfitReadyTime: '07:00',
      eveningSortTime: '20:00',
      dryingDelayHours: 24,
    },
    todayOutfit: 'validated',
    dryingSince: [],
    ...overrides,
  };
}

const off = {
  morningNotification: false,
  eveningSortNotification: false,
  laundryDryNotification: false,
};

describe('planNotifications', () => {
  it('plans nothing while every notification is off (opt-in)', () => {
    const settings = { ...input().settings, ...off };
    expect(
      planNotifications(input({ settings, dryingSince: [new Date('2026-12-01T08:00:00Z')] })),
    ).toEqual([]);
  });

  it('plans the next mornings, from tomorrow once today’s has passed', () => {
    const settings = { ...input().settings, ...off, morningNotification: true };
    const mornings = planNotifications(input({ settings }));
    expect(mornings).toHaveLength(MORNING_DAYS_AHEAD);
    expect(mornings[0]).toEqual({
      kind: 'morning',
      id: 'morning:2026-12-02',
      at: new Date('2026-12-02T06:00:00Z'),
    });
    expect(mornings.at(-1)?.id).toBe('morning:2026-12-08');
  });

  it('includes today’s morning while it is still to come', () => {
    const settings = { ...input().settings, ...off, morningNotification: true };
    const early = new Date('2026-12-01T05:30:00Z'); // 06:30 in Paris
    const mornings = planNotifications(input({ now: early, settings, todayOutfit: 'none' }));
    expect(mornings[0]?.id).toBe('morning:2026-12-01');
    expect(mornings).toHaveLength(MORNING_DAYS_AHEAD);
  });

  it('skips today’s morning once the outfit is validated', () => {
    const settings = { ...input().settings, ...off, morningNotification: true };
    const early = new Date('2026-12-01T05:30:00Z'); // 06:30 in Paris
    const mornings = planNotifications(input({ now: early, settings, todayOutfit: 'validated' }));
    expect(mornings[0]?.id).toBe('morning:2026-12-02');
    expect(mornings).toHaveLength(MORNING_DAYS_AHEAD);
  });

  it('keeps the wall-clock time across a daylight saving switch', () => {
    const settings = { ...input().settings, ...off, morningNotification: true };
    // Friday 26 March 2027; summer time starts on Sunday 28.
    const mornings = planNotifications(input({ now: new Date('2027-03-26T12:00:00Z'), settings }));
    expect(mornings[0]?.at).toEqual(new Date('2027-03-27T06:00:00Z'));
    expect(mornings[1]?.at).toEqual(new Date('2027-03-28T05:00:00Z'));
  });

  it('reminds of the evening sort only while today’s outfit awaits it', () => {
    const settings = { ...input().settings, ...off, eveningSortNotification: true };
    expect(planNotifications(input({ settings }))).toEqual([
      { kind: 'eveningSort', id: 'eveningSort:2026-12-01', at: new Date('2026-12-01T19:00:00Z') },
    ]);
    expect(planNotifications(input({ settings, todayOutfit: 'sorted' }))).toEqual([]);
  });

  it('does not remind of a sort whose time has passed', () => {
    const settings = { ...input().settings, ...off, eveningSortNotification: true };
    const late = new Date('2026-12-01T19:30:00Z');
    expect(planNotifications(input({ now: late, settings }))).toEqual([]);
  });

  it('tells once per batch of drying pieces when it is dry', () => {
    const settings = { ...input().settings, ...off, laundryDryNotification: true };
    const plan = planNotifications(
      input({
        settings,
        dryingSince: [
          new Date('2026-12-01T08:00:00Z'),
          new Date('2026-12-01T08:00:00Z'),
          new Date('2026-11-30T18:00:00Z'),
        ],
      }),
    );
    expect(plan).toEqual([
      {
        kind: 'laundryDry',
        id: 'laundryDry:2026-12-01T18:00:00.000Z',
        at: new Date('2026-12-01T18:00:00Z'),
        pieceCount: 1,
      },
      {
        kind: 'laundryDry',
        id: 'laundryDry:2026-12-02T08:00:00.000Z',
        at: new Date('2026-12-02T08:00:00Z'),
        pieceCount: 2,
      },
    ]);
  });

  it('follows the drying time and skips the pieces already dry', () => {
    const settings = {
      ...input().settings,
      ...off,
      laundryDryNotification: true,
      dryingDelayHours: 6,
    };
    const plan = planNotifications(
      input({
        settings,
        dryingSince: [new Date('2026-12-01T08:00:00Z'), new Date('2026-12-01T02:00:00Z')],
      }),
    );
    expect(plan.map((notification) => notification.at)).toEqual([new Date('2026-12-01T14:00:00Z')]);
  });

  it('holds what dries at night until the outfit time, in one notification', () => {
    const settings = { ...input().settings, ...off, laundryDryNotification: true };
    const plan = planNotifications(
      input({
        settings,
        dryingSince: [
          // Dry at 23:00 and 03:00 in Paris.
          new Date('2026-11-30T22:00:00Z'),
          new Date('2026-12-01T02:00:00Z'),
        ],
        // Tuesday 21:00 in Paris.
        now: new Date('2026-12-01T20:00:00Z'),
      }),
    );
    expect(plan).toEqual([
      {
        kind: 'laundryDry',
        id: 'laundryDry:2026-12-02T06:00:00.000Z',
        at: new Date('2026-12-02T06:00:00Z'),
        pieceCount: 2,
      },
    ]);
  });

  it('orders every notification, soonest first', () => {
    const plan = planNotifications(input({ dryingSince: [new Date('2026-12-01T08:00:00Z')] }));
    expect(plan.slice(0, 3).map((notification) => notification.kind)).toEqual([
      'eveningSort',
      'morning',
      'laundryDry',
    ]);
  });
});
