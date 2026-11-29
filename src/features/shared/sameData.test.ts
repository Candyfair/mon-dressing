import { keepIfSame, sameData } from './sameData';

describe('sameData', () => {
  it('compares nested data, dates and sets by value', () => {
    const read = () => ({
      total: 2,
      at: new Date('2026-11-29T08:00:00Z'),
      pieces: [{ id: 'a', photo: null }],
      selected: new Set(['a']),
    });
    expect(sameData(read(), read())).toBe(true);
    expect(sameData(read(), { ...read(), total: 3 })).toBe(false);
    expect(sameData(read(), { ...read(), at: new Date('2026-11-29T09:00:00Z') })).toBe(false);
    expect(sameData(read(), { ...read(), pieces: [{ id: 'b', photo: null }] })).toBe(false);
    expect(sameData(read(), { ...read(), selected: new Set(['b']) })).toBe(false);
    expect(sameData({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(sameData([1], { 0: 1 })).toBe(false);
    expect(sameData(new Map([['a', 1]]), new Map([['a', 2]]))).toBe(false);
  });
});

describe('keepIfSame', () => {
  it('keeps the value shown when nothing changed', () => {
    const current = { ids: ['a'] };
    expect(keepIfSame(current, { ids: ['a'] })).toBe(current);
    const next = { ids: ['b'] };
    expect(keepIfSame(current, next)).toBe(next);
  });
});
