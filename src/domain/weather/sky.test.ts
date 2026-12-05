import { skyOf } from './sky';

describe('skyOf', () => {
  it.each([
    [0, 'clear'],
    [1, 'clear'],
    [2, 'partlyCloudy'],
    [3, 'overcast'],
    [45, 'fog'],
    [53, 'drizzle'],
    [57, 'freezingRain'],
    [61, 'lightRain'],
    [63, 'rain'],
    [65, 'heavyRain'],
    [67, 'freezingRain'],
    [75, 'snow'],
    [81, 'showers'],
    [86, 'snowShowers'],
    [96, 'thunderstorm'],
    [42, 'overcast'],
  ] as const)('reads code %i as %s', (code, sky) => {
    expect(skyOf(code)).toBe(sky);
  });
});
