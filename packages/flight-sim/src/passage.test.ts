import { dispatches, MAX_DISPATCHES, type DispatchPlace } from './passage';
import { planFlight } from './plan';
import { flightStateAt } from './state';
import { ACROSS_THE_ROOM, LAX, NYC } from './__fixtures__/cities';

const T0 = 1_770_000_000_000;
const PLACES: DispatchPlace[] = [
  { label: 'Los Angeles, California', ...LAX },
  { label: 'New York, New York', ...NYC },
  { label: 'Flagstaff, Arizona', lat: 35.1983, lon: -111.6513 },
  { label: 'Denver, Colorado', lat: 39.7392, lon: -104.9903 },
  { label: 'Kansas City, Missouri', lat: 39.0997, lon: -94.5786 },
  { label: 'Indianapolis, Indiana', lat: 39.7684, lon: -86.1581 },
  { label: 'Altoona, Pennsylvania', lat: 40.5187, lon: -78.3947 },
];

/** Two plans of the same route: one bird lives, one dies. Same public half. */
function aLivingAndADeadBird() {
  let living;
  let dead;
  for (let seed = 0; (living === undefined || dead === undefined) && seed < 100_000; seed++) {
    const plan = planFlight({ origin: LAX, destination: NYC, departsAtMs: T0, seed, conditions: { windComponentKmh: -20 } });
    if (plan.secret.outcome === 'delivered') living ??= plan;
    else dead ??= plan;
  }
  if (living === undefined || dead === undefined) throw new Error('no pair found');
  return { living, dead };
}

describe('Passage', () => {
  const { living, dead } = aLivingAndADeadBird();

  it('[M2-06] a line is emitted only once its moment has passed', () => {
    const flight = living.pub;
    expect(dispatches(flight, PLACES, flight.departsAtMs - 1)).toEqual([]);
    const all = dispatches(flight, PLACES, flight.arrivesAtMs + 86_400_000);
    expect(all.length).toBeGreaterThan(2);
    for (let i = 0; i < all.length; i++) {
      const line = all[i]!;
      // Visible from its own moment, not a millisecond before.
      expect(dispatches(flight, PLACES, line.atMs).map((l) => l.atMs)).toContain(line.atMs);
      expect(dispatches(flight, PLACES, line.atMs - 1).map((l) => l.atMs)).not.toContain(line.atMs);
      if (i > 0) expect(line.atMs).toBeGreaterThan(all[i - 1]!.atMs);
      expect(line.atMs).toBeLessThan(flight.arrivesAtMs);
    }
  });

  it('[M2-06] no line before the resolution reveals whether the bird survives', () => {
    expect(dead.pub).toEqual(living.pub);
    const before = dead.secret.resolveAtMs - 1;
    expect(dispatches(dead.pub, PLACES, before)).toEqual(dispatches(living.pub, PLACES, before));
  });

  it('[M2-06] lines name a real nearby place and use no exclamation points or percentages', () => {
    const lines = dispatches(living.pub, PLACES, living.pub.arrivesAtMs);
    const labels = PLACES.map((p) => p.label);
    for (const line of lines) {
      expect(labels.some((label) => line.text.includes(label))).toBe(true);
      expect(line.text).not.toMatch(/[!%]/);
      expect(line.text.toLowerCase()).not.toMatch(/progress|failed|error|retry|sent|deliver/);
      expect(line.text).toMatch(/\.$/);
    }
    expect(lines[0]!.text).toBe('Released from Los Angeles, California.');
    expect(lines.some((l) => l.text.startsWith('Over Altoona, Pennsylvania.') || l.text.startsWith('Over Indianapolis, Indiana.'))).toBe(true);
  });

  it('[M2-06] the weather the bird was released into is reported, and calm air is not', () => {
    const windy = dispatches(living.pub, PLACES, living.pub.arrivesAtMs, { weather: { windComponentKmh: -20, stormIntensity: 0.7 } });
    expect(windy.some((l) => l.text.endsWith('Holding against a headwind.'))).toBe(true);
    expect(windy.some((l) => l.text.endsWith('Weather closing in.'))).toBe(true);
    const tail = dispatches(living.pub, PLACES, living.pub.arrivesAtMs, { weather: { windComponentKmh: 20, stormIntensity: 0 } });
    expect(tail.some((l) => l.text.endsWith('Riding a tailwind.'))).toBe(true);
    const calm = dispatches(living.pub, PLACES, living.pub.arrivesAtMs);
    expect(calm.every((l) => /^(Released from|Over) [^.]+, [^.]+\.$/.test(l.text))).toBe(true);
  });

  it('[M6-04] a flight with a new place at every report has as many lines as there can be, and no more', () => {
    // A place wherever the bird can be, so no report names the one before it.
    const everywhere = Array.from({ length: 200 }, (_, i) => {
      const { position } = flightStateAt(living.pub, living.pub.departsAtMs + ((living.pub.arrivesAtMs - living.pub.departsAtMs) * i) / 199);
      return { label: `Place ${i}, Kansas`, ...position };
    });
    expect(dispatches(living.pub, everywhere, living.pub.arrivesAtMs)).toHaveLength(MAX_DISPATCHES);
  });

  it('[M2-06] with no places to name, the feed stays silent rather than invent one', () => {
    expect(dispatches(living.pub, [], living.pub.arrivesAtMs)).toEqual([]);
  });

  it('[M2-06] a lost bird\'s feed ends where it fell, once the loss is known', () => {
    const deathAtMs = dead.secret.resolveAtMs;
    const after = dispatches(dead.pub, PLACES, dead.pub.arrivesAtMs + 1, { endedAtMs: deathAtMs });
    expect(after.length).toBeGreaterThan(0);
    expect(after.every((l) => l.atMs < deathAtMs)).toBe(true);
    // Nothing that was shown before the loss is taken back.
    expect(after).toEqual(dispatches(dead.pub, PLACES, deathAtMs - 1));
  });

  it('[M2-06] never repeats a place back to back, and a short hop says little', () => {
    const lines = dispatches(living.pub, PLACES, living.pub.arrivesAtMs);
    for (let i = 1; i < lines.length; i++) {
      expect(lines[i]!.text.replace(/^Released from |^Over /, '').split('.')[0]).not.toBe(
        lines[i - 1]!.text.replace(/^Released from |^Over /, '').split('.')[0],
      );
    }
    const hop = planFlight({ origin: LAX, destination: ACROSS_THE_ROOM, departsAtMs: T0, seed: 1 }).pub;
    expect(dispatches(hop, PLACES, hop.arrivesAtMs).map((l) => l.text)).toEqual(['Released from Los Angeles, California.']);
  });
});
