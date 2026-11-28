/**
 * @jest-environment node
 */
import { eq, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';

import type { SubtypeKey } from '../../domain/catalogue/subtypes';
import type { DayContext } from '../../domain/types';
import { ensureDefaults } from '../bootstrap';
import { garmentEvents, garments, outfitItems, outfits } from '../schema';
import { createTestDb, type TestDb } from '../testing/createTestDb';
import { loadEngineGarments } from './engineInputs';
import { applyLifecycle, insertGarment } from './garmentLifecycle';
import {
  daySort,
  finishSort,
  saveProbableOutfit,
  todayOutfit,
  undoValidation,
  validateOutfit,
  sortedChoices,
  washesAvoidedThisMonth,
} from './outfits';
import { getActiveWardrobe } from './wardrobes';

const T0 = new Date('2026-11-19T07:00:00.000Z');
const LATER = new Date('2026-11-19T07:05:00.000Z');
const DATE = '2026-11-19';
const CONTEXT: DayContext = { activity: 'office', commuteModes: ['bike'], occasion: 'everyday' };
const deps = (now: Date) => ({ now, newId: randomUUID });

function setup() {
  const { db } = createTestDb();
  ensureDefaults(db, { now: T0, newId: randomUUID, timeZone: 'Europe/Paris' });
  const wardrobeId = getActiveWardrobe(db).id;
  const pieces: [string, SubtypeKey][] = [
    ['tee', 'tshirt'],
    ['shirt', 'shirt'],
    ['jeans', 'jeans'],
    ['sneakers', 'sneakers'],
  ];
  for (const [id, subtype] of pieces) {
    insertGarment(
      db,
      {
        id,
        wardrobeId,
        subtype,
        isFavorite: false,
        statementPiece: false,
        needsIroning: false,
        usages: [],
        photoOriginalPath: `photos/${id}/original.jpg`,
        cutout: { status: 'pending' },
      },
      { now: T0 },
    );
  }
  return { db, wardrobeId };
}

function wearCount(db: TestDb, id: string) {
  return db.select().from(garments).where(eq(garments.id, id)).get()?.wearCount;
}

function events(db: TestDb, garmentId: string) {
  return db
    .select()
    .from(garmentEvents)
    .where(eq(garmentEvents.garmentId, garmentId))
    .orderBy(garmentEvents.occurredAt, sql`rowid`)
    .all()
    .map((event) => [event.type, event.source]);
}

function outfitRows(db: TestDb) {
  return db.select().from(outfits).all();
}

describe('validateOutfit', () => {
  it('writes the outfit with its context and wears every piece', () => {
    const { db, wardrobeId } = setup();
    const selection = { top: 'tee', bottom: 'jeans', shoes: 'sneakers' };

    expect(
      validateOutfit(db, { wardrobeId, date: DATE, context: CONTEXT, selection }, deps(T0)),
    ).toEqual({ ok: true });

    const today = todayOutfit(db, wardrobeId, DATE);
    expect(today).toEqual({ status: 'validated', id: expect.any(String), selection });
    expect(outfitRows(db)).toEqual([
      expect.objectContaining({
        status: 'validated',
        activity: 'office',
        commuteModes: ['bike'],
        occasion: 'everyday',
        validatedAt: T0,
      }),
    ]);
    expect([wearCount(db, 'tee'), wearCount(db, 'jeans'), wearCount(db, 'sneakers')]).toEqual([
      1, 1, 1,
    ]);
    expect(events(db, 'tee')).toEqual([['worn', 'today']]);
  });

  it('writes nothing when a piece cannot be worn', () => {
    const { db, wardrobeId } = setup();
    applyLifecycle(
      db,
      [{ garmentId: 'jeans', command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' } }],
      deps(T0),
    );

    const result = validateOutfit(
      db,
      { wardrobeId, date: DATE, context: CONTEXT, selection: { top: 'tee', bottom: 'jeans' } },
      deps(LATER),
    );

    expect(result).toMatchObject({ ok: false, reason: 'notAllowed' });
    expect(outfitRows(db)).toEqual([]);
    expect(db.select().from(outfitItems).all()).toEqual([]);
    expect(wearCount(db, 'tee')).toBe(0);
    expect(todayOutfit(db, wardrobeId, DATE)).toEqual({ status: 'none' });
  });
  it('is refused while the day is already validated', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    validateOutfit(db, { ...day, selection: { top: 'tee', bottom: 'jeans' } }, deps(T0));

    expect(
      validateOutfit(db, { ...day, selection: { top: 'shirt', bottom: 'jeans' } }, deps(LATER)),
    ).toEqual({ ok: false, reason: 'alreadyValidated' });
    expect([wearCount(db, 'tee'), wearCount(db, 'shirt'), wearCount(db, 'jeans')]).toEqual([
      1, 0, 1,
    ]);
    expect(todayOutfit(db, wardrobeId, DATE)).toMatchObject({
      selection: { top: 'tee', bottom: 'jeans' },
    });
  });
});

describe('undoValidation', () => {
  it('takes back the wears, then a new validation reuses the day’s row', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    validateOutfit(db, { ...day, selection: { top: 'tee', bottom: 'jeans' } }, deps(T0));

    expect(undoValidation(db, wardrobeId, DATE, deps(LATER))).toEqual({ ok: true });
    expect(todayOutfit(db, wardrobeId, DATE)).toEqual({ status: 'none' });
    expect([wearCount(db, 'tee'), wearCount(db, 'jeans')]).toEqual([0, 0]);
    expect(events(db, 'tee')).toEqual([
      ['worn', 'today'],
      ['unworn', 'today'],
    ]);

    validateOutfit(db, { ...day, selection: { top: 'shirt', bottom: 'jeans' } }, deps(LATER));
    expect(outfitRows(db)).toHaveLength(1);
    expect(todayOutfit(db, wardrobeId, DATE)).toMatchObject({
      status: 'validated',
      selection: { top: 'shirt', bottom: 'jeans' },
    });
    expect([wearCount(db, 'tee'), wearCount(db, 'shirt'), wearCount(db, 'jeans')]).toEqual([
      0, 1, 1,
    ]);
  });

  it('forgets an undone wear in the last-worn date', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    validateOutfit(db, { ...day, selection: { top: 'tee', bottom: 'jeans' } }, deps(T0));
    undoValidation(db, wardrobeId, DATE, deps(LATER));
    validateOutfit(db, { ...day, selection: { top: 'shirt', bottom: 'jeans' } }, deps(LATER));

    const lastWorn = new Map(
      loadEngineGarments(db, wardrobeId).map((garment) => [garment.id, garment.lastWornAt]),
    );
    expect(lastWorn.get('tee')).toBeNull();
    expect(lastWorn.get('shirt')).toEqual(LATER);
    expect(lastWorn.get('jeans')).toEqual(LATER);
  });

  it('is refused without a validation or once the outfit is sorted', () => {
    const { db, wardrobeId } = setup();
    expect(undoValidation(db, wardrobeId, DATE, deps(T0))).toEqual({
      ok: false,
      reason: 'notValidated',
    });

    validateOutfit(
      db,
      { wardrobeId, date: DATE, context: CONTEXT, selection: { top: 'tee', bottom: 'jeans' } },
      deps(T0),
    );
    db.update(outfits).set({ sortedAt: LATER }).run();

    expect(undoValidation(db, wardrobeId, DATE, deps(LATER))).toEqual({
      ok: false,
      reason: 'alreadySorted',
    });
    expect(wearCount(db, 'tee')).toBe(1);
  });
});

describe('saveProbableOutfit', () => {
  it('keeps the last outfit shown, and removes it when it has no piece', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };

    saveProbableOutfit(db, { ...day, selection: { top: 'tee', bottom: 'jeans' } }, deps(T0));
    saveProbableOutfit(db, { ...day, selection: { top: 'shirt', bottom: 'jeans' } }, deps(LATER));
    expect(outfitRows(db)).toEqual([
      expect.objectContaining({ status: 'probable', validatedAt: null }),
    ]);
    expect(
      db
        .select()
        .from(outfitItems)
        .all()
        .map((item) => item.garmentId)
        .sort(),
    ).toEqual(['jeans', 'shirt']);
    // A probable outfit wears nothing.
    expect(wearCount(db, 'shirt')).toBe(0);

    saveProbableOutfit(db, { ...day, selection: null }, deps(LATER));
    expect(outfitRows(db)).toEqual([]);
  });

  it('keeps an incomplete outfit, to sort on its pieces alone', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };

    saveProbableOutfit(db, { ...day, selection: { top: 'tee' } }, deps(T0));

    expect(outfitRows(db)).toEqual([expect.objectContaining({ status: 'probable' })]);
    expect(
      db
        .select()
        .from(outfitItems)
        .all()
        .map((item) => item.garmentId),
    ).toEqual(['tee']);
  });

  it('changes nothing once the outfit is validated', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    validateOutfit(db, { ...day, selection: { top: 'tee', bottom: 'jeans' } }, deps(T0));

    saveProbableOutfit(db, { ...day, selection: { top: 'shirt', bottom: 'jeans' } }, deps(LATER));

    expect(outfitRows(db).map((row) => row.status)).toEqual(['validated']);
  });

  it('changes nothing once the probable outfit is sorted', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    saveProbableOutfit(db, { ...day, selection: { top: 'tee' } }, deps(T0));
    // Nothing sorted: nothing was worn, the probable row is only marked sorted.
    finishSort(db, { ...day, selection: { top: 'tee' }, choices: {} }, deps(LATER));

    saveProbableOutfit(db, { ...day, selection: null }, deps(LATER));
    saveProbableOutfit(db, { ...day, selection: { top: 'shirt' } }, deps(LATER));

    expect(outfitRows(db)).toEqual([
      expect.objectContaining({ status: 'probable', sortedAt: LATER }),
    ]);
    expect(itemsOf(db)).toEqual(['tee']);
  });
});

function location(db: TestDb, id: string) {
  return db.select().from(garments).where(eq(garments.id, id)).get()?.location;
}

function itemsOf(db: TestDb) {
  return db
    .select()
    .from(outfitItems)
    .all()
    .map((item) => item.garmentId)
    .sort();
}

const EVENING = new Date('2026-11-19T19:30:00.000Z');

describe('daySort', () => {
  it('reads the validated outfit, else the probable one', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    expect(daySort(db, wardrobeId, DATE)).toEqual({ status: 'none' });

    saveProbableOutfit(db, { ...day, selection: { top: 'tee' } }, deps(T0));
    expect(daySort(db, wardrobeId, DATE)).toMatchObject({
      status: 'probable',
      selection: { top: 'tee' },
      sortedAt: null,
    });

    validateOutfit(db, { ...day, selection: { top: 'shirt', bottom: 'jeans' } }, deps(LATER));
    expect(daySort(db, wardrobeId, DATE)).toMatchObject({
      status: 'validated',
      selection: { top: 'shirt', bottom: 'jeans' },
    });

    // Undone: the probable outfit kept when the app went away is back.
    undoValidation(db, wardrobeId, DATE, deps(LATER));
    expect(daySort(db, wardrobeId, DATE)).toMatchObject({ status: 'probable' });
  });
});

describe('finishSort', () => {
  it('moves the sorted pieces and takes back the wear of a piece left unsorted', () => {
    const { db, wardrobeId } = setup();
    const selection = { top: 'tee', bottom: 'jeans', shoes: 'sneakers' };
    validateOutfit(db, { wardrobeId, date: DATE, context: CONTEXT, selection }, deps(T0));

    expect(
      finishSort(
        db,
        {
          wardrobeId,
          date: DATE,
          selection,
          choices: { tee: 'dirty', sneakers: 'stored' },
        },
        deps(EVENING),
      ),
    ).toEqual({ ok: true });

    expect(location(db, 'tee')).toBe('dirty');
    expect(wearCount(db, 'tee')).toBe(1);
    // The jeans were not sorted, so not worn.
    expect(location(db, 'jeans')).toBe('stored');
    expect(wearCount(db, 'jeans')).toBe(0);
    expect(events(db, 'jeans')).toEqual([
      ['worn', 'today'],
      ['unworn', 'eveningSort'],
    ]);
    expect(itemsOf(db)).toEqual(['sneakers', 'tee']);
    expect(daySort(db, wardrobeId, DATE)).toMatchObject({ status: 'validated', sortedAt: EVENING });
  });

  it('wears a probable outfit as it was at the end, rows changed and a piece added', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    saveProbableOutfit(db, { ...day, selection: { top: 'tee', shoes: 'sneakers' } }, deps(T0));

    // The shirt was worn instead of the tee; the jeans were added in the evening.
    const result = finishSort(
      db,
      {
        wardrobeId,
        date: DATE,
        selection: { top: 'shirt', bottom: 'jeans', shoes: 'sneakers' },
        choices: { shirt: 'airing', jeans: 'stored' },
      },
      deps(EVENING),
    );

    expect(result).toEqual({ ok: true });
    expect(outfitRows(db)).toEqual([
      expect.objectContaining({
        status: 'validated',
        validatedAt: EVENING,
        sortedAt: EVENING,
        activity: 'office',
      }),
    ]);
    expect(itemsOf(db)).toEqual(['jeans', 'shirt']);
    expect(events(db, 'shirt')).toEqual([
      ['worn', 'eveningSort'],
      ['locationChanged', 'eveningSort'],
    ]);
    expect(location(db, 'shirt')).toBe('airing');
    expect(wearCount(db, 'jeans')).toBe(1);
    // Neither the tee nor the shoes, left unsorted, were worn.
    expect(wearCount(db, 'tee')).toBe(0);
    expect(wearCount(db, 'sneakers')).toBe(0);
  });

  it('sorts a probable outfit with nothing worn without validating it', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    saveProbableOutfit(db, { ...day, selection: { top: 'tee' } }, deps(T0));

    finishSort(
      db,
      { wardrobeId, date: DATE, selection: { top: 'tee' }, choices: {} },
      deps(EVENING),
    );

    expect(outfitRows(db)).toEqual([
      expect.objectContaining({ status: 'probable', validatedAt: null, sortedAt: EVENING }),
    ]);
    expect(wearCount(db, 'tee')).toBe(0);
  });

  it('sorts a worn piece sent to the laundry during the day as chosen, its wear counted', () => {
    const { db, wardrobeId } = setup();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    const selection = { top: 'tee', bottom: 'jeans' };
    validateOutfit(db, { ...day, selection }, deps(T0));
    // Coffee at noon: both went to the laundry from the Wardrobe; the jeans
    // were washed and put away since.
    applyLifecycle(
      db,
      [
        { garmentId: 'tee', command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' } },
        { garmentId: 'jeans', command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' } },
      ],
      deps(LATER),
    );

    const result = finishSort(
      db,
      { wardrobeId, date: DATE, selection, choices: { tee: 'dirty', jeans: 'stored' } },
      deps(EVENING),
    );

    expect(result).toEqual({ ok: true });
    expect([location(db, 'tee'), location(db, 'jeans')]).toEqual(['dirty', 'stored']);
    expect([wearCount(db, 'tee'), wearCount(db, 'jeans')]).toEqual([1, 1]);
    expect(washesAvoidedThisMonth(db, wardrobeId, EVENING, 'Europe/Paris')).toBe(0);
  });

  it('wears a probable piece that went to the laundry during the day', () => {
    const { db, wardrobeId } = setup();
    const selection = { top: 'tee' };
    saveProbableOutfit(db, { wardrobeId, date: DATE, context: CONTEXT, selection }, deps(T0));
    applyLifecycle(
      db,
      [{ garmentId: 'tee', command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' } }],
      deps(LATER),
    );

    expect(
      finishSort(
        db,
        { wardrobeId, date: DATE, selection, choices: { tee: 'dirty' } },
        deps(EVENING),
      ),
    ).toEqual({ ok: true });
    expect(location(db, 'tee')).toBe('dirty');
    expect(wearCount(db, 'tee')).toBe(1);
    expect(daySort(db, wardrobeId, DATE)).toMatchObject({ status: 'validated', sortedAt: EVENING });
  });

  it('is refused without an outfit, a second time, and writes nothing when a move is refused', () => {
    const { db, wardrobeId } = setup();
    const sort = (choices: Record<string, 'airing' | 'dirty' | 'stored'>) =>
      finishSort(
        db,
        {
          wardrobeId,
          date: DATE,
          selection: { top: 'tee', shoes: 'sneakers' },
          choices,
        },
        deps(EVENING),
      );
    expect(sort({ tee: 'dirty' })).toEqual({ ok: false, reason: 'nothingToSort' });

    validateOutfit(
      db,
      { wardrobeId, date: DATE, context: CONTEXT, selection: { top: 'tee', shoes: 'sneakers' } },
      deps(T0),
    );
    // Shoes are never sent to the laundry: the whole sort is rolled back.
    expect(sort({ tee: 'dirty', sneakers: 'dirty' })).toMatchObject({
      ok: false,
      reason: 'notAllowed',
    });
    expect(location(db, 'tee')).toBe('stored');
    expect(itemsOf(db)).toEqual(['sneakers', 'tee']);
    expect(daySort(db, wardrobeId, DATE)).toMatchObject({ sortedAt: null });

    expect(sort({ tee: 'dirty' })).toEqual({ ok: true });
    expect(sort({ tee: 'dirty' })).toEqual({ ok: false, reason: 'alreadySorted' });
  });
});

describe('sortedChoices', () => {
  it('reads what each piece became at the sort, not where it went after', () => {
    const { db, wardrobeId } = setup();
    const selection = { top: 'tee', bottom: 'jeans', shoes: 'sneakers' };
    validateOutfit(db, { wardrobeId, date: DATE, context: CONTEXT, selection }, deps(T0));
    finishSort(
      db,
      {
        wardrobeId,
        date: DATE,
        selection,
        choices: { tee: 'airing', jeans: 'dirty', sneakers: 'stored' },
      },
      deps(EVENING),
    );
    // Later that evening, the aired tee goes to the laundry after all.
    applyLifecycle(
      db,
      [{ garmentId: 'tee', command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' } }],
      deps(new Date(EVENING.getTime() + 60_000)),
    );

    const id = outfitRows(db)[0]?.id ?? '';
    expect(sortedChoices(db, id, EVENING)).toEqual({
      tee: 'airing',
      jeans: 'dirty',
      sneakers: 'stored',
    });
  });

  it('reads the sort move of a piece worn from the balcony, written with its wear', () => {
    const { db, wardrobeId } = setup();
    applyLifecycle(
      db,
      [{ garmentId: 'tee', command: { type: 'setStatus', status: 'airing', source: 'wardrobe' } }],
      deps(T0),
    );
    const selection = { top: 'tee' };
    saveProbableOutfit(db, { wardrobeId, date: DATE, context: CONTEXT, selection }, deps(LATER));
    // Worn (balcony → wardrobe), then aired again, at the same time.
    finishSort(
      db,
      { wardrobeId, date: DATE, selection, choices: { tee: 'airing' } },
      deps(EVENING),
    );

    const id = outfitRows(db)[0]?.id ?? '';
    expect(sortedChoices(db, id, EVENING)).toEqual({ tee: 'airing' });
  });
});

describe('washesAvoidedThisMonth', () => {
  it('counts the pieces aired at an evening sort since the start of the month', () => {
    const { db, wardrobeId } = setup();
    const paris = 'Europe/Paris';
    // An airing from the Wardrobe does not count.
    applyLifecycle(
      db,
      [
        {
          garmentId: 'jeans',
          command: { type: 'setStatus', status: 'airing', source: 'wardrobe' },
        },
      ],
      deps(T0),
    );
    validateOutfit(
      db,
      { wardrobeId, date: DATE, context: CONTEXT, selection: { top: 'tee', bottom: 'jeans' } },
      deps(T0),
    );
    finishSort(
      db,
      {
        wardrobeId,
        date: DATE,
        selection: { top: 'tee', bottom: 'jeans' },
        choices: { tee: 'airing', jeans: 'dirty' },
      },
      deps(EVENING),
    );

    expect(washesAvoidedThisMonth(db, wardrobeId, EVENING, paris)).toBe(1);
    // A new month starts again from zero, at midnight in Paris.
    expect(
      washesAvoidedThisMonth(db, wardrobeId, new Date('2026-11-30T23:00:00.000Z'), paris),
    ).toBe(0);
  });

  it('does not count shoes aired: they are never washed', () => {
    const { db, wardrobeId } = setup();
    const selection = { top: 'tee', bottom: 'jeans', shoes: 'sneakers' };
    validateOutfit(db, { wardrobeId, date: DATE, context: CONTEXT, selection }, deps(T0));
    const result = finishSort(
      db,
      {
        wardrobeId,
        date: DATE,
        selection,
        choices: { tee: 'dirty', jeans: 'airing', sneakers: 'airing' },
      },
      deps(EVENING),
    );

    expect(result).toEqual({ ok: true });
    expect(washesAvoidedThisMonth(db, wardrobeId, EVENING, 'Europe/Paris')).toBe(1);
  });
});

describe('a piece worn from the balcony or the drying rack', () => {
  const NIGHT_BEFORE = new Date('2026-11-18T19:30:00.000Z');

  function since(db: TestDb, id: string) {
    return db.select().from(garments).where(eq(garments.id, id)).get()?.locationSince;
  }

  // The tee aired last night, the jeans dry on the rack.
  function setupAway() {
    const setUp = setup();
    applyLifecycle(
      setUp.db,
      [
        { garmentId: 'tee', command: { type: 'setStatus', status: 'airing', source: 'wardrobe' } },
        {
          garmentId: 'jeans',
          command: { type: 'setStatus', status: 'onDryingRack', source: 'wardrobe' },
        },
      ],
      deps(NIGHT_BEFORE),
    );
    return setUp;
  }

  it('comes back to the wardrobe when worn, and returns with its date when the wear is undone', () => {
    const { db, wardrobeId } = setupAway();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    validateOutfit(db, { ...day, selection: { top: 'tee', bottom: 'jeans' } }, deps(T0));

    expect([location(db, 'tee'), location(db, 'jeans')]).toEqual(['stored', 'stored']);
    expect(events(db, 'tee').slice(1)).toEqual([
      ['worn', 'today'],
      ['locationChanged', 'today'],
    ]);

    undoValidation(db, wardrobeId, DATE, deps(LATER));

    expect([location(db, 'tee'), location(db, 'jeans')]).toEqual(['airing', 'onDryingRack']);
    // Still aired since last night, so still available this morning.
    expect([since(db, 'tee'), since(db, 'jeans')]).toEqual([NIGHT_BEFORE, NIGHT_BEFORE]);
  });

  it('keeps its first date when the wear is validated and undone twice', () => {
    const { db, wardrobeId } = setupAway();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    const selection = { top: 'tee', bottom: 'jeans' };
    const AGAIN = new Date(LATER.getTime() + 60_000);
    const LAST = new Date(LATER.getTime() + 120_000);
    validateOutfit(db, { ...day, selection }, deps(T0));
    undoValidation(db, wardrobeId, DATE, deps(LATER));
    validateOutfit(db, { ...day, selection }, deps(AGAIN));
    undoValidation(db, wardrobeId, DATE, deps(LAST));

    expect([location(db, 'tee'), location(db, 'jeans')]).toEqual(['airing', 'onDryingRack']);
    expect([since(db, 'tee'), since(db, 'jeans')]).toEqual([NIGHT_BEFORE, NIGHT_BEFORE]);
  });

  it('stays where it was put when it moved after the wear', () => {
    const { db, wardrobeId } = setupAway();
    const day = { wardrobeId, date: DATE, context: CONTEXT };
    validateOutfit(db, { ...day, selection: { top: 'tee', bottom: 'jeans' } }, deps(T0));
    applyLifecycle(
      db,
      [{ garmentId: 'tee', command: { type: 'setStatus', status: 'dirty', source: 'wardrobe' } }],
      deps(LATER),
    );

    undoValidation(db, wardrobeId, DATE, deps(LATER));

    expect([location(db, 'tee'), location(db, 'jeans')]).toEqual(['dirty', 'onDryingRack']);
    expect(wearCount(db, 'tee')).toBe(0);
  });

  it('returns when left unsorted, without counting as a wash avoided', () => {
    const { db, wardrobeId } = setupAway();
    const selection = { top: 'tee', bottom: 'jeans' };
    validateOutfit(db, { wardrobeId, date: DATE, context: CONTEXT, selection }, deps(T0));

    finishSort(
      db,
      { wardrobeId, date: DATE, selection, choices: { jeans: 'stored' } },
      deps(EVENING),
    );

    expect(location(db, 'tee')).toBe('airing');
    expect(since(db, 'tee')).toEqual(NIGHT_BEFORE);
    expect(location(db, 'jeans')).toBe('stored');
    expect(washesAvoidedThisMonth(db, wardrobeId, EVENING, 'Europe/Paris')).toBe(0);
  });

  it('counts once when the aired piece of a probable outfit is aired again', () => {
    const { db, wardrobeId } = setupAway();
    const selection = { top: 'tee' };
    saveProbableOutfit(db, { wardrobeId, date: DATE, context: CONTEXT, selection }, deps(T0));

    finishSort(
      db,
      { wardrobeId, date: DATE, selection, choices: { tee: 'airing' } },
      deps(EVENING),
    );

    expect(location(db, 'tee')).toBe('airing');
    expect(since(db, 'tee')).toEqual(EVENING);
    expect(events(db, 'tee').slice(1)).toEqual([
      ['worn', 'eveningSort'],
      ['locationChanged', 'eveningSort'],
      ['locationChanged', 'eveningSort'],
    ]);
    expect(washesAvoidedThisMonth(db, wardrobeId, EVENING, 'Europe/Paris')).toBe(1);
  });
});
