import { wheelOffset, wheelTarget } from './wheelMath';

describe('wheelOffset', () => {
  it('draws each item at its nearest place around the centre, looping', () => {
    expect(wheelOffset(3, 3, 24)).toBe(0);
    expect(wheelOffset(4, 3, 24)).toBe(1);
    // 23 h sits just above 0 h.
    expect(wheelOffset(23, 0, 24)).toBe(-1);
    expect(wheelOffset(0, 23, 24)).toBe(1);
    // Unwrapped positions after several turns.
    expect(wheelOffset(2, 26, 24)).toBe(0);
    expect(wheelOffset(1, -0.5, 12)).toBeCloseTo(1.5);
  });
});

describe('wheelTarget', () => {
  it('rests on the nearest item after a slow drag', () => {
    expect(wheelTarget(7, -40, 0, 40)).toBe(8);
    expect(wheelTarget(7, -15, 0, 40)).toBe(7);
    expect(wheelTarget(7, 80, 0, 40)).toBe(5);
  });

  it('carries on in the direction of a flick', () => {
    const slow = wheelTarget(0, -40, -100, 40);
    const fast = wheelTarget(0, -40, -2000, 40);
    expect(slow).toBe(1);
    expect(fast).toBeGreaterThan(5);
  });
});
