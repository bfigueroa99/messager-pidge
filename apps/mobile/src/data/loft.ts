import { dueHomeAtMs, formatDueAt, loftStatus } from '@pidge/flight-sim';

/**
 * One row of `public.loft` (`supabase/migrations/0024_loft_view.sql`): one of
 * the caller's birds. The two flight times are there while it is on its way to
 * someone, `due_home_at` once it has arrived and is coming back, and none of the
 * three when it is home.
 */
export interface LoftRow {
  readonly pigeon_id: string;
  readonly name: string;
  readonly is_alive: boolean;
  readonly departs_at: string | null;
  readonly arrives_at: string | null;
  readonly due_home_at: string | null;
}

function availableAtMs({ departs_at, arrives_at, due_home_at }: LoftRow): number | null {
  if (due_home_at !== null) return Date.parse(due_home_at);
  if (departs_at === null || arrives_at === null) return null;
  return dueHomeAtMs({ departsAtMs: Date.parse(departs_at), arrivesAtMs: Date.parse(arrives_at) });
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
      availableAtMs: availableAtMs(r),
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
