import { deathPointAt, nearestPlace } from './place';
import { interpolate } from './geo';
import { LAX, NYC, TOKYO } from './__fixtures__/cities';

const T0 = 1_770_000_000_000;
const ALTOONA = { name: 'Altoona', lat: 40.5187, lon: -78.3947 };
const PITTSBURGH = { name: 'Pittsburgh', lat: 40.4406, lon: -79.9959 };
const HONOLULU = { name: 'Honolulu', lat: 21.3069, lon: -157.8583 };

describe('where a bird fell', () => {
  it('[M2-04] places the death on the route at the fraction of the way it had flown', () => {
    const route = { origin: LAX, destination: NYC, departsAtMs: T0, arrivesAtMs: T0 + 1000 };
    expect(deathPointAt(route, T0 + 400)).toEqual(interpolate(LAX, NYC, 0.4));
    // A death time outside the flight is clamped onto the route, never off it.
    expect(deathPointAt(route, T0 - 50)).toEqual(LAX);
    expect(deathPointAt(route, T0 + 5000)).toEqual(interpolate(LAX, NYC, 1));
  });

  it('[M2-04] refuses a time it cannot read rather than placing a bird nowhere', () => {
    const route = { origin: LAX, destination: NYC, departsAtMs: T0, arrivesAtMs: T0 + 1000 };
    expect(() => deathPointAt(route, Number.NaN)).toThrow(RangeError);
    expect(() => deathPointAt({ ...route, departsAtMs: Number.NaN }, T0)).toThrow(RangeError);
  });

  it('[M2-04] a flight with no duration places the death at its origin', () => {
    expect(deathPointAt({ origin: LAX, destination: NYC, departsAtMs: T0, arrivesAtMs: T0 }, T0)).toEqual(LAX);
  });

  it('[M2-04] names the nearest place by great-circle distance, across the antimeridian', () => {
    expect(nearestPlace([PITTSBURGH, ALTOONA], { lat: 40.5, lon: -78.4 })?.name).toBe('Altoona');
    // At 179.5°E, a place at 179.5°W is 1° away across the seam; one at 175°E
    // is 4.5° away. A naive longitude difference (359° against 4.5°) picks
    // the wrong one.
    const acrossSeam = { name: 'across', lat: 0, lon: -179.5 };
    const sameSide = { name: 'same side', lat: 0, lon: 175 };
    expect(nearestPlace([sameSide, acrossSeam], { lat: 0, lon: 179.5 })?.name).toBe('across');
    expect(nearestPlace([HONOLULU, { name: 'Tokyo', ...TOKYO }], { lat: 25, lon: -170 })?.name).toBe('Honolulu');
    expect(nearestPlace([], LAX)).toBeNull();
  });
});
