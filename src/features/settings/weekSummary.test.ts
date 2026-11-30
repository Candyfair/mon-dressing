import { weekSummary } from './weekSummary';

describe('weekSummary', () => {
  it('counts the working days of each activity, in order, as in AN1', () => {
    expect(
      weekSummary({
        1: 'office',
        2: 'office',
        3: 'remote',
        4: 'office',
        5: 'remote',
        6: 'relax',
        7: 'relax',
      }),
    ).toEqual([
      { activity: 'office', days: 3 },
      { activity: 'remote', days: 2 },
    ]);
  });

  it('shows the rest days when the whole week is rest', () => {
    const rest = 'relax' as const;
    expect(weekSummary({ 1: rest, 2: rest, 3: rest, 4: rest, 5: rest, 6: rest, 7: rest })).toEqual([
      { activity: 'relax', days: 7 },
    ]);
  });

  it('is empty before the week is set', () => {
    expect(weekSummary({ 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 7: null })).toEqual(
      [],
    );
  });
});
