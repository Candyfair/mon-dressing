import { minuteIndex, MINUTES, parseClockTime, toLocalTime } from './clockTime';

describe('clock times', () => {
  it('reads and writes the stored « HH:MM »', () => {
    expect(parseClockTime('08:30')).toEqual({ hour: 8, minute: 30 });
    expect(toLocalTime({ hour: 7, minute: 5 })).toBe('07:05');
    expect(toLocalTime(parseClockTime('20:00'))).toBe('20:00');
  });

  it('puts a minute on the nearest 5-minute step of the wheel', () => {
    expect(MINUTES).toHaveLength(12);
    expect(minuteIndex(30)).toBe(6);
    expect(minuteIndex(32)).toBe(6);
    expect(minuteIndex(58)).toBe(0);
  });
});
