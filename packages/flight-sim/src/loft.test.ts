import { HOME_REST_MS } from './constants';
import { planFlight, planHomeLeg } from './plan';
import { dueHomeAtMs, loftStatus, type LoftBird } from './loft';

const T = Date.UTC(2026, 11, 22, 12, 0, 0);
const HOUR = 3_600_000;

const bird = (name: string, availableAtMs: number | null, isAlive = true): LoftBird => ({ name, isAlive, availableAtMs });

describe('loftStatus', () => {
  it('[M3-03] a bird whose availability has passed is home', () => {
    const s = loftStatus([bird('Wren', T - 1), bird('Sparrow', null), bird('Ash', T)], T);
    expect(s.birds).toEqual([
      { name: 'Wren', state: 'home' },
      { name: 'Sparrow', state: 'home' },
      { name: 'Ash', state: 'home' },
    ]);
    expect(s.empty).toBe(false);
    expect(s.nextDue).toBeNull();
  });

  it('[M3-03] a bird still out is away until it is due back, and keeps its place in the list', () => {
    const s = loftStatus([bird('Wren', T + 2 * HOUR), bird('Sparrow', null), bird('Ash', T + 1)], T);
    expect(s.birds).toEqual([
      { name: 'Wren', state: 'away', dueAtMs: T + 2 * HOUR },
      { name: 'Sparrow', state: 'home' },
      { name: 'Ash', state: 'away', dueAtMs: T + 1 },
    ]);
    expect(s.empty).toBe(false);
    expect(s.nextDue).toBeNull();
  });

  it('[M3-03] when every bird is away the loft names the one due back first', () => {
    const s = loftStatus([bird('Wren', T + 5 * HOUR), bird('Sparrow', T + 2 * HOUR), bird('Ash', T + 9 * HOUR)], T);
    expect(s.empty).toBe(true);
    expect(s.nextDue).toEqual({ name: 'Sparrow', dueAtMs: T + 2 * HOUR });
  });

  it('[M3-03] two birds due at the same moment: the first in the loft is named, every time', () => {
    const s = loftStatus([bird('Wren', T + HOUR), bird('Ash', T + HOUR)], T);
    expect(s.nextDue).toEqual({ name: 'Wren', dueAtMs: T + HOUR });
    expect(loftStatus([bird('Ash', T + HOUR), bird('Wren', T + HOUR)], T).nextDue?.name).toBe('Ash');
  });

  it('[M3-03] a dead bird is neither home nor due', () => {
    const s = loftStatus([bird('Wren', T + HOUR), bird('Sparrow', null, false), bird('Ash', T - HOUR, false)], T);
    expect(s.birds).toEqual([{ name: 'Wren', state: 'away', dueAtMs: T + HOUR }]);
    expect(s.empty).toBe(true);
    expect(s.nextDue).toEqual({ name: 'Wren', dueAtMs: T + HOUR });
  });

  it('[M3-03] a loft whose birds are all lost is empty and expects no one', () => {
    const s = loftStatus([bird('Wren', null, false), bird('Sparrow', T + HOUR, false)], T);
    expect(s.birds).toEqual([]);
    expect(s.empty).toBe(true);
    expect(s.nextDue).toBeNull();
  });

  it('[M3-03] a bird is home from the exact millisecond it is due, never before', () => {
    expect(loftStatus([bird('Wren', T)], T - 1).birds[0]!.state).toBe('away');
    expect(loftStatus([bird('Wren', T)], T).birds[0]!.state).toBe('home');
  });

  it('[M3-03] a non-finite time is refused rather than read as home or away', () => {
    expect(() => loftStatus([bird('Wren', T)], Number.NaN)).toThrow(RangeError);
    expect(() => loftStatus([bird('Wren', Number.POSITIVE_INFINITY)], T)).toThrow(RangeError);
    expect(() => loftStatus([bird('Wren', Number.NaN)], T)).toThrow(RangeError);
    expect(() => loftStatus([bird('Wren', Number.NEGATIVE_INFINITY)], T)).toThrow(RangeError);
    expect(() => loftStatus([bird('Wren', T)], Number.POSITIVE_INFINITY)).toThrow(RangeError);
    // A dead bird's time is never read, so a bad one there is not an error.
    expect(loftStatus([bird('Wren', Number.NaN, false), bird('Ash', null)], T).birds).toEqual([{ name: 'Ash', state: 'home' }]);
  });

  it('[M3-03] a loft with no birds at all is empty and expects no one', () => {
    expect(loftStatus([], T)).toEqual({ birds: [], empty: true, nextDue: null });
  });

  it('[M3-03] one living bird home is enough: a dead one beside it does not make the loft empty', () => {
    const s = loftStatus([bird('Wren', T + HOUR, false), bird('Ash', T - HOUR)], T);
    expect(s).toEqual({ birds: [{ name: 'Ash', state: 'home' }], empty: false, nextDue: null });
  });
});

describe('dueHomeAtMs', () => {
  it('[M0-34] a bird on its way out is due home after its arrival, its rest and the same way back', () => {
    const LAX = { lat: 34.0522, lon: -118.2437 };
    const NYC = { lat: 40.7128, lon: -74.006 };
    const outbound = planFlight({ origin: LAX, destination: NYC, departsAtMs: 1_700_000_000_000, seed: 1 });
    const { departsAtMs, arrivesAtMs } = outbound.pub;

    expect(dueHomeAtMs({ departsAtMs: 0, arrivesAtMs: 4 * HOUR })).toBe(4 * HOUR + HOME_REST_MS + 4 * HOUR);
    // What the engine then plans for it, to the millisecond.
    const home = planHomeLeg({ outbound, seed: 1 });
    expect(Math.abs(home!.pub.arrivesAtMs - dueHomeAtMs({ departsAtMs, arrivesAtMs }))).toBeLessThan(1);
  });
});
