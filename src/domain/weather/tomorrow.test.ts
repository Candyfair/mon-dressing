import type { DayContext } from '../types';
import { buildForecast, type DaySpec, WMO } from './__fixtures__/buildForecast';
import { tomorrowOutlook } from './tomorrow';
import { activeDayWindow, constrainingWindows, type WindowSettings } from './windows';

const DAY = { date: '2026-11-22', timeZone: 'Europe/Paris' };
const SETTINGS: WindowSettings = {
  officeDepartureTime: '08:30',
  officeReturnTime: '18:30',
  lunchOutingEnabled: false,
  activeDayStart: '09:00',
  activeDayEnd: '20:00',
};
const OFFICE: DayContext = { activity: 'office', commuteModes: ['walking'], occasion: 'everyday' };
const REMOTE: DayContext = { activity: 'remote', commuteModes: [], occasion: 'everyday' };

function outlook(spec: Omit<DaySpec, 'date'>, context: DayContext = OFFICE) {
  return tomorrowOutlook({
    forecast: buildForecast({ date: DAY.date, ...spec }),
    windows: constrainingWindows(DAY, context, SETTINGS),
    activeDay: activeDayWindow(DAY, SETTINGS),
    timeZone: DAY.timeZone,
  });
}

describe('tomorrowOutlook', () => {
  it('gives the active day’s lowest and highest air temperature, rounded', () => {
    // 9 h to 19 h: 11 → 16.4, the night hours left out.
    const result = outlook({
      felt: 12,
      temperature: (hour) => (hour < 9 || hour >= 20 ? 0 : 11 + (hour - 9) * 0.54),
    });
    expect(result).toMatchObject({ min: 11, max: 16 });
  });

  it('names the rain’s times of day', () => {
    expect(outlook({ felt: 12, rain: { 14: 60 } })?.sky).toEqual({
      kind: 'rain',
      periods: ['afternoon'],
    });
    expect(outlook({ felt: 12, rain: { 9: 50, 19: 70 } })?.sky).toEqual({
      kind: 'rain',
      periods: ['morning', 'evening'],
    });
    expect(outlook({ felt: 12, rain: 80 })?.sky).toEqual({
      kind: 'rain',
      periods: ['morning', 'afternoon', 'evening'],
    });
  });

  it('ignores rain under the threshold and outside the active day', () => {
    expect(outlook({ felt: 12, rain: { 7: 90, 14: 30 } })?.sky.kind).not.toBe('rain');
  });

  it('tells snow, a sunny day, a cloudy day and a clear sky apart', () => {
    expect(outlook({ felt: 0, rain: 80, weatherCode: WMO.snow })?.sky).toEqual({ kind: 'snow' });
    expect(outlook({ felt: 12, weatherCode: WMO.clear })?.sky).toEqual({ kind: 'sunnyAllDay' });
    expect(outlook({ felt: 12, weatherCode: WMO.overcast })?.sky).toEqual({ kind: 'cloudy' });
    expect(
      outlook({ felt: 12, weatherCode: (hour) => (hour < 16 ? WMO.clear : WMO.overcast) })?.sky,
    ).toEqual({ kind: 'clearSky' });
  });

  it('dresses the frog for snow, then rain, then the engine’s category', () => {
    expect(outlook({ felt: 0, weatherCode: WMO.snow })?.mascot).toBe('snow');
    expect(outlook({ felt: 25, rain: { 15: 50 } })?.mascot).toBe('rain');
    expect(outlook({ felt: 25 })?.mascot).toBe('heatwave');
    expect(outlook({ felt: 18 })?.mascot).toBe('sunny');
    expect(outlook({ felt: 12 })?.mascot).toBe('cloudy');
    expect(outlook({ felt: 5 })?.mascot).toBe('cold');
  });

  it('takes the category from the commutes, as the engine does', () => {
    // Cold at 8 h 30 on the way out, mild the rest of the day.
    const spec = { felt: (hour: number) => (hour === 8 ? 5 : 18) };
    expect(outlook(spec, OFFICE)?.mascot).toBe('cold');
    expect(outlook(spec, REMOTE)?.mascot).toBe('sunny');
  });

  it('is unknown when the forecast does not cover tomorrow', () => {
    expect(
      tomorrowOutlook({
        forecast: buildForecast({ date: '2026-11-21', felt: 12 }),
        windows: constrainingWindows(DAY, OFFICE, SETTINGS),
        activeDay: activeDayWindow(DAY, SETTINGS),
        timeZone: DAY.timeZone,
      }),
    ).toBeNull();
  });
});
