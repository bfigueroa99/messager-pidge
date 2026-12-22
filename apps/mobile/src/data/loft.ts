import { formatDueAt, loftStatus } from '@pidge/flight-sim';

/**
 * One of the caller's birds, as the loft reads it. `available_at` is when it
 * is back: today the arrival of the flight it is on (the reaper frees a bird
 * the instant it lands, `0006`); once M2-02 lands (Q-006), the landing at
 * home. `null` for a bird that is not out.
 */
export interface LoftRow {
  readonly pigeon_id: string;
  readonly name: string;
  readonly is_alive: boolean;
  readonly available_at: string | null;
}

/** One line per living bird, already in words, plus the §5 empty line. */
export interface LoftView {
  readonly birds: readonly ({ readonly id: string } & (
    | { readonly state: 'home'; readonly name: string }
    | { readonly state: 'away'; readonly name: string; readonly dueAt: string }
  ))[];
  /** "The loft is empty. Sparrow is due home at …" — null when a bird is home. */
  readonly empty: null | { readonly state: 'due'; readonly id: string; readonly name: string; readonly dueAt: string } | { readonly state: 'none' };
}

/**
 * `[M3-04]` The caller's loft, in words. Who is home comes from the engine
 * (`loftStatus`) and every time from `formatDueAt`; the screen only draws.
 */
export function toLoftView(
  rows: readonly LoftRow[],
  nowMs: number,
  offsetMinutesAt: (epochMs: number) => number,
): LoftView {
  const living = rows.filter((r) => r.is_alive);
  const status = loftStatus(
    rows.map((r) => ({
      name: r.name,
      isAlive: r.is_alive,
      availableAtMs: r.available_at === null ? null : Date.parse(r.available_at),
    })),
    nowMs,
  );
  // loftStatus keeps the living birds in order, so the two lists line up.
  const birds = status.birds.map((b, i) => {
    const id = living[i]!.pigeon_id;
    return b.state === 'home'
      ? { id, state: 'home' as const, name: b.name }
      : { id, state: 'away' as const, name: b.name, dueAt: formatDueAt(b.dueAtMs, nowMs, offsetMinutesAt) };
  });
  let empty: LoftView['empty'] = null;
  if (status.empty) {
    empty = status.nextDue === null
      ? { state: 'none' }
      : {
          state: 'due',
          // loftStatus names the first of equals; so does findIndex.
          id: living[status.birds.findIndex((b) => b.state === 'away' && b.dueAtMs === status.nextDue!.dueAtMs)]!.pigeon_id,
          name: status.nextDue.name,
          dueAt: formatDueAt(status.nextDue.dueAtMs, nowMs, offsetMinutesAt),
        };
  }
  return { birds, empty };
}

/** The device's offset east of UTC at an instant (DST-aware). */
export function deviceOffsetMinutesAt(epochMs: number): number {
  return -new Date(epochMs).getTimezoneOffset();
}
