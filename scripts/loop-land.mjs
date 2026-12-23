#!/usr/bin/env node
/**
 * Land a finished iteration onto the loop's branch, safely next to others
 * (M0-20).
 *
 *   node scripts/loop-land.mjs --id M2-01 --outcome "one line on what landed"
 *        [--mode item|split|hardening|audit|plan|failed] [--state '{"key": …}']
 *
 * With one iteration at a time, landing was "edit state.json, commit, push".
 * With several (M0-19), every one of them edits the same lines of
 * `.loop/state.json` — `iteration`, `last_outcome`, `test_count_floor` — and
 * the second to push would conflict on all of them. So an iteration no longer
 * writes those itself. This script, run once the work is committed:
 *
 *   1. fetches the loop's branch and rebases the iteration's commits onto it.
 *      A conflict only in `.loop/state.json` is resolved by keeping the
 *      branch's copy (step 2 rewrites it anyway); a conflict anywhere else
 *      aborts the rebase, leaves the commits as they were, and exits 2 — the
 *      iteration resolves it like any merge, never by force;
 *   2. on top of the rebased commits, writes state.json from the branch's
 *      copy: `iteration + 1`, `last_outcome`, `consecutive_failures`, the
 *      counter of a HARDENING or AUDIT, `test_count_floor` raised to the tests
 *      now declared, anything in `--state`, and removes this iteration's claim
 *      file. Commits `<ID>: land — iteration N`;
 *   3. pushes as a plain fast-forward. Refused (another iteration landed in
 *      between) → drop the landing commit and go back to step 1.
 *
 * Because step 2 is recomputed on every attempt, two landings can never both
 * call themselves the same iteration. Nothing is ever force-pushed.
 *
 * Exit codes: 0 landed; 2 error (dirty tree, no claim, a real conflict,
 * retries exhausted). Prints JSON.
 *
 * Environment: LOOP_ROOT, LOOP_REMOTE (default origin), LOOP_BRANCH,
 * LOOP_LAND_RETRIES (default 10).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { claimPath } from './lib/claims.mjs';
import { LOOP_BRANCH } from './lib/roadmap.mjs';
import { countDeclaredTests } from './lib/test-count.mjs';

const ROOT = process.env.LOOP_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), '..');
const REMOTE = process.env.LOOP_REMOTE ?? 'origin';
const BRANCH = process.env.LOOP_BRANCH ?? LOOP_BRANCH;
const RETRIES = Number.parseInt(process.env.LOOP_LAND_RETRIES ?? '10', 10);
// A refused push means another iteration just moved the branch. Waiting a
// random moment before the next try keeps racers from colliding in lockstep.
const backoff = (attempt) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.floor(Math.random() * 250 * attempt));
const STATE = join('.loop', 'state.json');
const MODES = new Set(['item', 'split', 'hardening', 'audit', 'plan', 'failed']);

const git = (...args) =>
  execFileSync('git', ['-C', ROOT, ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    // A rebase must never stop to open an editor in an unattended run.
    env: { ...process.env, GIT_EDITOR: 'true' },
  }).trim();
const tryGit = (...args) => {
  try {
    git(...args);
    return true;
  } catch {
    return false;
  }
};

function done(code, result) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(code);
}

const { values } = parseArgs({
  options: { id: { type: 'string' }, outcome: { type: 'string' }, mode: { type: 'string', default: 'item' }, state: { type: 'string' } },
});
const id = values.id ?? '';
let claimRel;
try {
  claimRel = claimPath(id);
} catch (err) {
  done(2, { landed: null, error: `--id: ${err.message}` });
}
if (!values.outcome) done(2, { landed: null, error: '--outcome is required: one line on what this iteration landed' });
if (!MODES.has(values.mode)) done(2, { landed: null, error: `--mode must be one of ${[...MODES].join(', ')}` });
let extra = {};
if (values.state !== undefined) {
  try {
    extra = JSON.parse(values.state);
  } catch (err) {
    done(2, { landed: null, error: `--state is not JSON: ${err.message}` });
  }
  if (extra === null || typeof extra !== 'object' || Array.isArray(extra)) done(2, { landed: null, error: '--state must be a JSON object' });
  // The counters are this script's to compute, and paused / budget /
  // max_parallel are a person's.
  for (const key of ['iteration', 'paused', 'budget', 'max_parallel', 'branch', 'consecutive_failures', 'last_outcome']) {
    if (key in extra) done(2, { landed: null, error: `--state may not set ${key}` });
  }
}

if (git('status', '--porcelain') !== '') done(2, { landed: null, error: 'the working tree is not clean; commit the work first' });
if (!existsSync(join(ROOT, claimRel))) {
  done(2, { landed: null, error: `${claimRel} is not in this checkout: claim with node scripts/loop-claim.mjs before landing` });
}

/** Is a rebase stopped part-way in this checkout? */
const rebasing = () => ['rebase-merge', 'rebase-apply'].some((d) => existsSync(resolve(ROOT, git('rev-parse', '--git-path', d))));

/** Rebase onto the branch, settling state.json-only conflicts. */
function rebaseOnto(tracking) {
  if (tryGit('rebase', '-q', tracking)) return null;
  for (let step = 0; rebasing(); step++) {
    const conflicted = git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean);
    if (step > 200 || conflicted.some((f) => f !== STATE)) {
      tryGit('rebase', '--abort');
      const outside = conflicted.filter((f) => f !== STATE);
      return outside.length === 0 ? ['(the rebase would not finish)'] : outside;
    }
    if (conflicted.length > 0) {
      // During a rebase "ours" is the branch being rebased onto: keep its
      // state.json; the landing commit rewrites it from there.
      git('checkout', '--ours', '--', STATE);
      git('add', '--', STATE);
    }
    // A commit that only touched state.json is empty now: skip it.
    if (!tryGit('rebase', tryGit('diff', '--cached', '--quiet') ? '--skip' : '--continue') && !rebasing()) break;
  }
  return null;
}

const tracking = `refs/remotes/${REMOTE}/${BRANCH}`;
let lastError = '';
for (let attempt = 1; attempt <= RETRIES; attempt++) {
  git('fetch', '-q', REMOTE, `+refs/heads/${BRANCH}:${tracking}`);
  const conflicts = rebaseOnto(tracking);
  if (conflicts !== null) {
    done(2, { landed: null, error: 'rebasing onto the loop branch conflicts outside .loop/state.json; resolve it and land again', conflicts });
  }
  if (!existsSync(join(ROOT, claimRel))) {
    done(2, { landed: null, error: `${claimRel} vanished while rebasing: another iteration released or stole this claim` });
  }

  const state = JSON.parse(readFileSync(join(ROOT, STATE), 'utf8'));
  const previous = state.iteration ?? 0;
  const next = {
    ...state,
    ...extra,
    iteration: previous + 1,
    last_outcome: values.outcome,
    consecutive_failures: values.mode === 'failed' ? (state.consecutive_failures ?? 0) + 1 : 0,
    test_count_floor: Math.max(state.test_count_floor ?? 0, countDeclaredTests(ROOT)),
  };
  // docs/LOOP.md §6/§7: the counter records the iteration the mode ran as.
  if (values.mode === 'hardening') next.last_hardening_iteration = previous;
  if (values.mode === 'audit') next.last_audit_iteration = previous;
  if (state.current_item === id) Object.assign(next, { current_item: null, claimed_at: null, claimed_by: null });
  writeFileSync(join(ROOT, STATE), `${JSON.stringify(next, null, 2)}\n`);
  rmSync(join(ROOT, claimRel));
  git('add', '-A', '--', STATE, claimRel);
  git('commit', '-q', '-m', `${id}: land — iteration ${next.iteration}`, '-m', values.outcome);

  try {
    git('push', '-q', REMOTE, `HEAD:refs/heads/${BRANCH}`);
  } catch (err) {
    lastError = `${err.stderr ?? err.message}`.trim();
    git('reset', '-q', '--hard', 'HEAD~1');
    backoff(attempt);
    continue;
  }
  done(0, { landed: id, iteration: next.iteration, attempt, commit: git('rev-parse', '--short', 'HEAD') });
}

done(2, { landed: null, error: `the landing push was refused ${RETRIES} time(s)`, last_error: lastError });
