/**
 * Who is home. PRODUCT.md §7, The Loft: a released bird is unavailable until
 * it is back; §5's row "The loft is empty. Sparrow is due home at 6:20 AM."
 * needs a rule for which bird is named. A component must not compute it.
 *
 * The engine does not decide *when* a bird is back. The caller supplies
 * `availableAtMs`: the outbound arrival while the bird is on its way out,
 * `pigeons.due_home_at` (M2-02) once it has arrived. The rule here is the same.
 */

/** A bird as the loft sees it. `availableAtMs` null: never flown, or back. */
export interface LoftBird {
  readonly name: string;
  readonly isAlive: boolean;
  readonly availableAtMs: number | null;
}

export type LoftBirdStatus =
  | { readonly name: string; readonly state: 'home' }
  | { readonly name: string; readonly state: 'away'; readonly dueAtMs: number };

export interface LoftStatus {
  /** Living birds only, in the order given. The dead are the Columbarium's. */
  readonly birds: readonly LoftBirdStatus[];
  /** No living bird is home (including a loft whose birds are all lost). */
  readonly empty: boolean;
  /**
   * When the loft is empty, the bird due back first — ties go to the one
   * listed first, so the same loft always names the same bird. Null when a
   * bird is home, or when no living bird is out to come back.
   */
  readonly nextDue: { readonly name: string; readonly dueAtMs: number } | null;
}

function requireFinite(value: number, what: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`loftStatus: ${what} must be a finite epoch ms, got ${value}`);
}

export function loftStatus(birds: readonly LoftBird[], nowMs: number): LoftStatus {
  requireFinite(nowMs, 'nowMs');

  const statuses: LoftBirdStatus[] = [];
  let nextDue: { name: string; dueAtMs: number } | null = null;

  for (const bird of birds) {
    if (!bird.isAlive) continue;
    const due = bird.availableAtMs;
    if (due === null) {
      statuses.push({ name: bird.name, state: 'home' });
      continue;
    }
    requireFinite(due, `${bird.name}'s availableAtMs`);
    if (due <= nowMs) {
      statuses.push({ name: bird.name, state: 'home' });
      continue;
    }
    statuses.push({ name: bird.name, state: 'away', dueAtMs: due });
    if (nextDue === null || due < nextDue.dueAtMs) nextDue = { name: bird.name, dueAtMs: due };
  }

  const empty = statuses.every((s) => s.state === 'away');
  return { birds: statuses, empty, nextDue: empty ? nextDue : null };
}
