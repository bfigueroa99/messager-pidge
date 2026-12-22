import { haversineKm } from './geo';
import { planFlight } from './plan';
import { flightStateAt, lostStateAt } from './state';
import { formatAboutDuration, formatDistance, formatDistanceSpoken, formatEta, formatEtaSpoken } from './format';
import { LAX, NYC } from './__fixtures__/cities';

const T0 = 1_770_000_000_000;
const plan = planFlight({ origin: LAX, destination: NYC, departsAtMs: T0, seed: 11 });
const f = plan.pub;
const totalMs = f.arrivesAtMs - f.departsAtMs;

describe('flightStateAt', () => {
  it('[M0-04] sits at the origin before departure', () => {
    const s = flightStateAt(f, T0 - 1000);
    expect(s.phase).toBe('scheduled');
    expect(s.progress).toBe(0);
    expect(s.position).toEqual(LAX);
  });

  it('[M0-04] is at the destination once the arrival time has passed', () => {
    const s = flightStateAt(f, f.arrivesAtMs + 86_400_000);
    expect(s.phase).toBe('arrived');
    expect(s.progress).toBe(1);
    expect(s.remainingMs).toBe(0);
    expect(s.position).toEqual(NYC);
  });

  it('[M0-04] is exactly halfway at the halfway point', () => {
    const s = flightStateAt(f, T0 + totalMs / 2);
    expect(s.phase).toBe('in_flight');
    expect(s.progress).toBeCloseTo(0.5, 6);
    expect(s.position.lat).toBeCloseTo(39.5103, 2);
    expect(s.remainingKm).toBeCloseTo(haversineKm(LAX, NYC) / 2, 0);
  });

  it('[M0-04] advances monotonically and never rewinds', () => {
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const s = flightStateAt(f, T0 + (totalMs * i) / 100);
      expect(s.progress).toBeGreaterThanOrEqual(prev);
      prev = s.progress;
    }
  });

  it('[M0-04] is a pure function of time — reopening the app never replays a journey', () => {
    // Closing the app for six hours and reopening must land the bird exactly
    // where wall-clock time says it is, with no animation from where it was.
    const t = T0 + totalMs * 0.4;
    expect(flightStateAt(f, t)).toEqual(flightStateAt(f, t));
    const sixHoursLater = flightStateAt(f, t + 6 * 3_600_000);
    expect(sixHoursLater.progress).toBeGreaterThan(flightStateAt(f, t).progress);
  });

  it('[M0-04] points the bird along the arc, not straight at the destination', () => {
    const early = flightStateAt(f, T0 + totalMs * 0.05);
    const late = flightStateAt(f, T0 + totalMs * 0.95);
    expect(early.headingDeg).not.toBeCloseTo(late.headingDeg, 1);
  });
});

describe('lostStateAt', () => {
  it('[M0-04] pins a lost bird where it fell, forever', () => {
    const s = lostStateAt(f, 0.42);
    expect(s.phase).toBe('lost');
    expect(s.progress).toBe(0.42);
    expect(s.remainingMs).toBe(0);
    expect(lostStateAt(f, 0.42)).toEqual(s);
  });
});

describe('formatEta', () => {
  it('[M0-04] matches the original copy for a multi-day flight', () => {
    expect(formatEta(93_600_000)).toBe('1d 2h away');
  });

  it('[M0-04] renders hours and minutes under a day', () => {
    expect(formatEta(24_000_000)).toBe('6h 40m away');
  });

  it('[M0-04] renders minutes under an hour', () => {
    expect(formatEta(1_080_000)).toBe('18m away');
  });

  it('[M0-04] says "arriving" in the final minute', () => {
    expect(formatEta(30_000)).toBe('arriving');
    expect(formatEta(0)).toBe('arriving');
  });

  it('[M0-04] drops a zero remainder rather than printing "1d 0h"', () => {
    expect(formatEta(86_400_000)).toBe('1d away');
    expect(formatEta(7_200_000)).toBe('2h away');
  });

  it('[M0-04] never shows a percentage or a speed', () => {
    for (const ms of [30_000, 1_080_000, 24_000_000, 93_600_000]) {
      expect(formatEta(ms)).not.toMatch(/%|mph|km\/h/);
    }
  });
});

describe('formatDistance', () => {
  it('[M0-04] renders miles with a thousands separator and no decimals', () => {
    expect(formatDistance(5433, 'imperial')).toBe('3,376 mi');
  });

  it('[M0-04] renders kilometres the same way', () => {
    expect(formatDistance(5433, 'metric')).toBe('5,433 km');
  });

  it('[M0-04] handles short distances without a separator', () => {
    expect(formatDistance(8, 'metric')).toBe('8 km');
  });
});

describe('formatEtaSpoken and formatDistanceSpoken', () => {
  it('[M5-04] say in words exactly what the card abbreviates', () => {
    expect(formatEtaSpoken(93_600_000)).toBe('1 day 2 hours away');
    expect(formatEtaSpoken(24_000_000)).toBe('6 hours 40 minutes away');
    expect(formatEtaSpoken(1_080_000)).toBe('18 minutes away');
    expect(formatEtaSpoken(30_000)).toBe('arriving');
    expect(formatEtaSpoken(86_400_000)).toBe('1 day away');
    expect(formatEtaSpoken(3_660_000)).toBe('1 hour 1 minute away');
    expect(formatDistanceSpoken(5433, 'imperial')).toBe('3,376 miles');
    expect(formatDistanceSpoken(5433, 'metric')).toBe('5,433 kilometers');
    expect(formatDistanceSpoken(1, 'metric')).toBe('1 kilometer');
  });

  it('[M5-04] never disagree with the card, whatever is left', () => {
    for (let ms = 0; ms < 8 * 86_400_000; ms += 1_234_567) {
      const abbreviated = formatEtaSpoken(ms).replace(/ (day|hour|minute)s?/g, (_, unit: string) => unit[0]!);
      expect(abbreviated).toBe(formatEta(ms));
    }
  });
});

describe('formatAboutDuration', () => {
  const H = 3_600_000;
  const M = 60_000;

  it('[M5-07] rounds to what a preview can promise, instead of cutting the rest off', () => {
    // Los Angeles to New York in still air. `formatEta` drops the 12 minutes.
    expect(formatAboutDuration(24 * H + 12 * M)).toBe('1 day');
    expect(formatAboutDuration(24 * H + 47 * M)).toBe('1 day 1 hour');
    expect(formatAboutDuration(47 * H + 40 * M)).toBe('2 days');
    expect(formatAboutDuration(6 * H + 38 * M)).toBe('6 hours 40 minutes');
    expect(formatAboutDuration(6 * H + 4 * M)).toBe('6 hours');
    expect(formatAboutDuration(18 * M + 10_000)).toBe('18 minutes');
  });

  it('[M5-07] never rounds across a unit into something no one says, and never down to nothing', () => {
    expect(formatAboutDuration(23 * H + 58 * M)).toBe('1 day');
    expect(formatAboutDuration(59 * M + 40_000)).toBe('1 hour');
    expect(formatAboutDuration(90_000)).toBe('2 minutes');
    expect(formatAboutDuration(5_000)).toBe('1 minute');
  });

  it('[M5-07] is never further off than half of the step it rounds to', () => {
    for (let ms = M; ms < 7 * 24 * H; ms += 7_654_321) {
      const said = [...formatAboutDuration(ms).matchAll(/(\d+) (day|hour|minute)/g)].reduce(
        (sum, [, count, unit]) => sum + Number(count) * (unit === 'day' ? 24 * H : unit === 'hour' ? H : M),
        0,
      );
      const step = ms < H ? M : ms < 24 * H ? 10 * M : H;
      expect(Math.abs(said - ms)).toBeLessThanOrEqual(step / 2);
    }
  });
});
