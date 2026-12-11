/**
 * Claims, so more than one iteration can run at a time (M0-19).
 *
 * Until M0-19 the loop had one claim slot — `current_item` / `claimed_at` in
 * `.loop/state.json` — and a live claim stopped every other firing. Two
 * iterations could never overlap, and two that tried would both rewrite the
 * same three lines of state.json.
 *
 * Now a claim is one file per item, `.loop/claims/<ID>.json`. Two iterations
 * that claim different items add different files, so their claim commits
 * rebase onto each other without a conflict; two that claim the same item add
 * the same file, so the second one's rebase conflicts and it knows it lost.
 * The push of the claim commit is a fast-forward onto the loop's branch, which
 * is the compare-and-swap: only one of two racing pushes can land
 * (`scripts/loop-claim.mjs`).
 *
 * How many may run at once is a person's knob, `max_parallel` in state.json
 * (`LOOP_MAX_PARALELO` overrides it for one run). It defaults to 1, which is
 * exactly the old behaviour: any live claim stops the firing.
 *
 * The legacy slot is still read, so a claim written by an iteration that
 * predates M0-19 is honoured, not ignored.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** docs/LOOP.md §0's lease: a claim younger than this is a live iteration. */
export const LIVE_CLAIM_MS = 90 * 60_000;

/** Where claim files live, relative to the repository root. */
export const CLAIMS_DIR = join('.loop', 'claims');

/**
 * Claims that are not a roadmap item: the modes that change loop-wide
 * counters or write the roadmap's structure. At most one of each runs.
 */
export const MODE_CLAIMS = Object.freeze(['HARDENING', 'AUDIT', 'PLAN']);

const CLAIM_FILE_RE = /^([A-Z]\d+-\d+|HARDENING|AUDIT|PLAN)\.json$/;

/** `.loop/claims/M2-01.json` for `M2-01`. Refuses anything that is not an ID. */
export function claimPath(id) {
  if (!CLAIM_FILE_RE.test(`${id}.json`)) throw new Error(`not a claimable ID: ${JSON.stringify(id)}`);
  return join(CLAIMS_DIR, `${id}.json`);
}

/**
 * Every claim in the tree: the files under .loop/claims/ plus the legacy
 * state.json slot. A file that does not parse is still a claim (someone is
 * holding the item); it is reported with `claimedAtMs: NaN` and treated as
 * stale, so a corrupt file cannot wedge an item forever.
 *
 * @returns {Array<{item: string, claimed_at: string | null, claimed_by: string | null,
 *   claimedAtMs: number, source: 'file' | 'state'}>}
 */
export function readClaims(root, state) {
  const claims = [];
  const dir = join(root, CLAIMS_DIR);
  if (existsSync(dir)) {
    for (const entry of readdirSync(dir).sort()) {
      const match = entry.match(CLAIM_FILE_RE);
      if (match === null) continue;
      let data = {};
      try {
        data = JSON.parse(readFileSync(join(dir, entry), 'utf8'));
      } catch {
        data = {};
      }
      const claimedAt = typeof data.claimed_at === 'string' ? data.claimed_at : null;
      claims.push({
        item: match[1],
        claimed_at: claimedAt,
        claimed_by: typeof data.claimed_by === 'string' ? data.claimed_by : null,
        claimedAtMs: Date.parse(claimedAt ?? ''),
        source: 'file',
      });
    }
  }
  const legacy = state?.current_item ?? null;
  if (legacy !== null && !claims.some((c) => c.item === legacy)) {
    claims.push({
      item: legacy,
      claimed_at: state.claimed_at ?? null,
      claimed_by: state.claimed_by ?? null,
      claimedAtMs: Date.parse(state.claimed_at ?? ''),
      source: 'state',
    });
  }
  return claims;
}

/** A claim is live while it is younger than the lease. */
export function isLive(claim, nowMs) {
  return !Number.isNaN(claim.claimedAtMs) && nowMs - claim.claimedAtMs < LIVE_CLAIM_MS;
}

/**
 * How many iterations may hold a live claim at once. `LOOP_MAX_PARALELO`
 * (one run's override) wins over state.json's `max_parallel`; anything that is
 * not a whole number of at least 1 falls back to 1, the safe old behaviour.
 */
export function maxParallel(state, env = process.env) {
  for (const raw of [env.LOOP_MAX_PARALELO, state?.max_parallel]) {
    if (raw === undefined || raw === null || raw === '') continue;
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 1) return n;
  }
  return 1;
}
