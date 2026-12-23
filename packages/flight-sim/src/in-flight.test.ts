import { LAX, NYC, TOKYO } from './__fixtures__/cities';
import { formatEta } from './format';
import { inFlight, LISTING_HOLDS_MS, whereabouts } from './in-flight';
import type { DispatchPlace } from './passage';
import type { PublicFlight } from './types';

const HOUR = 3_600_000;
const T0 = Date.UTC(2026, 11, 22, 16, 12);

const flight = (over: Partial<PublicFlight> = {}): PublicFlight => ({
  origin: LAX,
  destination: NYC,
  departsAtMs: T0,
  arrivesAtMs: T0 + 22 * HOUR,
  distanceKm: 3936,
  initialBearingDeg: 66,
  effectiveSpeedKmh: 178.3,
  simVersion: 1,
  ...over,
});

describe('inFlight', () => {
  it('[M5-02] keeps the birds still in the air, the next to land first', () => {
    const birds = [
      { id: 'late', arrivesAtMs: T0 + 30 * HOUR },
      { id: 'landed', arrivesAtMs: T0 - 1 },
      { id: 'landing now', arrivesAtMs: T0 },
      { id: 'soon', arrivesAtMs: T0 + HOUR },
    ];
    expect(inFlight(birds, { listedAtMs: T0 - HOUR, nowMs: T0 }).map((bird) => bird.id)).toEqual(['soon', 'late']);
    // The caller's own list is left as it was.
    expect(birds[0]!.id).toBe('late');
  });

  it('[M5-02] birds due at the same moment stay in the order given, and a time that is not one is refused', () => {
    const tied = [
      { id: 'a', arrivesAtMs: T0 + HOUR },
      { id: 'b', arrivesAtMs: T0 + HOUR },
    ];
    expect(inFlight(tied, { listedAtMs: T0, nowMs: T0 }).map((bird) => bird.id)).toEqual(['a', 'b']);
    expect(() => inFlight([{ arrivesAtMs: Number.NaN }], { listedAtMs: T0, nowMs: T0 })).toThrow(RangeError);
  });
});

describe('inFlight, when this clock and the loft disagree', () => {
  const bird = { arrivesAtMs: T0 };
  const isUp = (listedAtMs: number, nowMs: number) => inFlight([bird], { listedAtMs, nowMs }).length === 1;

  it('[M5-02] a bird the loft has just listed is in the air, however late this clock says it is', () => {
    expect(isUp(T0 + 2 * 60_000, T0 + 2 * 60_000)).toBe(true);
    expect(isUp(T0 + 5 * HOUR, T0 + 5 * HOUR)).toBe(true);
  });

  it('[M5-02] once its time has passed, a listing is believed until the next two looks have had their chance', () => {
    const listedAtMs = T0 - 1000;
    expect(isUp(listedAtMs, listedAtMs + LISTING_HOLDS_MS - 1)).toBe(true);
    expect(isUp(listedAtMs, listedAtMs + LISTING_HOLDS_MS)).toBe(false);
  });

  it('[M5-02] before its time, a bird stays in the air however old the listing', () => {
    expect(isUp(T0 - 20 * HOUR, T0 - 1)).toBe(true);
  });
});

describe('whereabouts', () => {
  const DENVER: DispatchPlace = { lat: 39.7392, lon: -104.9903, label: 'Denver, Colorado' };
  const LOS_ANGELES: DispatchPlace = { ...LAX, label: 'Los Angeles, California' };
  const HONOLULU: DispatchPlace = { lat: 21.3069, lon: -157.8583, label: 'Honolulu, Hawaii' };

  it('[M5-02] says over which place the bird is only when it really is over it', () => {
    expect(whereabouts(flight(), [LOS_ANGELES, DENVER], T0 + 60_000, 'imperial')).toBe('Over Los Angeles, California');
  });

  it('[M5-02] a hundred kilometres is as far as "over" goes', () => {
    // Due north of the bird, at the release: a degree is 111.2 km.
    const north = (km: number): DispatchPlace => ({ lat: LAX.lat + km / 111.195, lon: LAX.lon, label: 'Bakersfield, CA' });
    expect(whereabouts(flight(), [north(95)], T0, 'metric')).toBe('Over Bakersfield, CA');
    expect(whereabouts(flight(), [north(106)], T0, 'metric')).toBe('About 110 km from Bakersfield, CA');
    expect(whereabouts(flight(), [north(800)], T0, 'metric')).toBe('About 800 km from Bakersfield, CA');
  });

  it('[M5-02] away from every place it knows, says how far the nearest one is, never that it is there', () => {
    // Mid-Pacific, the nearest named place is a long way off.
    const crossing = flight({ origin: TOKYO, destination: LAX, arrivesAtMs: T0 + 50 * HOUR });
    expect(whereabouts(crossing, [HONOLULU], T0 + 25 * HOUR, 'imperial')).toMatch(
      /^About \d,\d\d0 mi from Honolulu, Hawaii$/,
    );
    expect(whereabouts(crossing, [HONOLULU], T0 + 25 * HOUR, 'metric')).toMatch(/^About \d,\d\d0 km from Honolulu, Hawaii$/);
  });

  it('[M5-02] changes no more often than the time left does, so the two are read together', () => {
    let lastNote: string | null = null;
    let lastEta = '';
    for (let ms = T0 + 5 * HOUR; ms < T0 + 6 * HOUR; ms += 1000) {
      const note = whereabouts(flight(), [LOS_ANGELES, DENVER], ms, 'imperial');
      const eta = formatEta(T0 + 22 * HOUR - ms);
      if (lastNote !== null && note !== lastNote) expect(eta).not.toBe(lastEta);
      lastNote = note;
      lastEta = eta;
    }
  });

  it('[M5-02] says nothing before the release, after the arrival, or with no place to name', () => {
    expect(whereabouts(flight(), [DENVER], T0 - 1, 'imperial')).toBeNull();
    expect(whereabouts(flight(), [DENVER], T0 + 22 * HOUR, 'imperial')).toBeNull();
    expect(whereabouts(flight(), [], T0 + HOUR, 'imperial')).toBeNull();
  });
});
