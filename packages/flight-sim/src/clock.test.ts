import { clockOffsetMs, scaledNow } from './clock';

describe('scaledNow', () => {
  it('[M1-09] a scale of 1 returns the real time unchanged', () => {
    expect(scaledNow(1_000, 5_000, 1)).toBe(5_000);
  });

  it('[M1-09] the epoch itself maps to itself regardless of scale', () => {
    expect(scaledNow(1_000, 1_000, 1440)).toBe(1_000);
  });

  it('[M1-09] with the scale at 1440 a 22-hour flight completes in 55 ± 2 seconds', () => {
    const epochMs = 0;
    const twentyTwoHoursMs = 22 * 60 * 60 * 1000;
    const realElapsedMs = twentyTwoHoursMs / 1440;

    expect(realElapsedMs).toBeGreaterThanOrEqual(53_000);
    expect(realElapsedMs).toBeLessThanOrEqual(57_000);
    expect(scaledNow(epochMs, epochMs + realElapsedMs, 1440)).toBe(epochMs + twentyTwoHoursMs);
  });

  it('[M1-09] a larger scale amplifies the same real elapsed time further', () => {
    const withoutScale = scaledNow(0, 1_000, 1) - 0;
    const withScale = scaledNow(0, 1_000, 1440) - 0;
    expect(withScale).toBeGreaterThan(withoutScale);
    expect(withScale).toBe(1_000 * 1440);
  });
});

describe('how far a clock is off', () => {
  const HOUR = 3_600_000;
  const TRUE_MS = 1_800_000_000_000;

  /** An answer that took `outMs` to reach the loft and `backMs` to come back, asked by a
   * device whose clock is ahead by `aheadMs`. */
  const answer = (aheadMs: number, outMs: number, backMs: number) => ({
    askedAtMs: TRUE_MS + aheadMs,
    loftMs: TRUE_MS + outMs,
    answeredAtMs: TRUE_MS + outMs + backMs + aheadMs,
  });

  it('[M7-01] a clock an hour fast or slow is corrected to within half the time the answer took', () => {
    for (const ahead of [HOUR, -HOUR, 10 * HOUR, 90_000]) {
      for (const [out, back] of [[0, 0], [40, 60], [0, 8_000], [8_000, 0]] as const) {
        const offset = clockOffsetMs(answer(ahead, out, back))!;
        expect(Math.abs(offset + ahead)).toBeLessThanOrEqual((out + back) / 2);
      }
    }
  });

  it('[M7-01] an answer that took long to come moves the clock no further than it could be off', () => {
    // A right clock is left exactly as it is, whichever way was the slow one.
    expect(clockOffsetMs(answer(0, 30_000, 0))).toBe(0);
    expect(clockOffsetMs(answer(0, 0, 30_000))).toBe(0);
    // And so is one whose fault is within what the answer cannot tell.
    expect(clockOffsetMs(answer(5_000, 10_000, 10_000))).toBe(0);
  });

  it('[M7-01] an answer that says nothing is no correction at all', () => {
    expect(clockOffsetMs({ askedAtMs: 0, answeredAtMs: 10, loftMs: Number.NaN })).toBeNull();
    // Put back while it waited: the two readings are not of the same clock.
    expect(clockOffsetMs({ askedAtMs: 10, answeredAtMs: 0, loftMs: 5 })).toBeNull();
  });
});
