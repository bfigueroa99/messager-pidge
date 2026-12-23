/**
 * Every clock read anywhere in the app passes through this one function
 * (M1-09). `scale` amplifies elapsed *real* time relative to `epochMs`, so a
 * flight timed in real hours can be watched end to end in real seconds
 * without lying about how much simulated time actually passed — at
 * `realNowMs === epochMs` nothing has elapsed yet regardless of scale, and
 * every millisecond of real time after that counts for `scale` app-clock
 * milliseconds.
 *
 * Pure: `realNowMs` is a parameter, never read from `Date.now()` — the
 * caller, never this engine, decides what "real" is.
 */
export function scaledNow(epochMs: number, realNowMs: number, scale: number): number {
  return epochMs + (realNowMs - epochMs) * scale;
}

/** One question put to the loft about the hour: when it was asked and when the answer
 * came, by this device's own clock, and the hour the loft gave. */
export interface LoftHour {
  readonly askedAtMs: number;
  readonly answeredAtMs: number;
  readonly loftMs: number;
}

/**
 * `[M7-01]` How far this device's clock is behind the loft's: what to add to it (INV-6).
 *
 * The loft wrote the hour down at some moment between the question and the answer, so
 * the true figure lies within the time the answer took, and nothing says where. A clock
 * that could be right is left alone, however long the answer took; one that could not is
 * corrected to the middle, which is never out by more than half that time.
 *
 * `null` when the answer says nothing: no hour in it, or a device whose clock was put
 * back while it waited.
 */
export function clockOffsetMs({ askedAtMs, answeredAtMs, loftMs }: LoftHour): number | null {
  const least = loftMs - answeredAtMs;
  const most = loftMs - askedAtMs;
  if (!(Number.isFinite(least) && Number.isFinite(most) && least <= most)) return null;
  return least <= 0 && most >= 0 ? 0 : (least + most) / 2;
}
