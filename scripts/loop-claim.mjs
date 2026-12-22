#!/usr/bin/env node
/**
 * Claim what this firing should do, atomically (M0-19).
 *
 *   node scripts/loop-claim.mjs            # select, claim, push; prints JSON
 *
 * docs/LOOP.md §2 always said "push the claim before implementing — this is
 * what stops two overlapping iterations doing the same work". This script is
 * that sentence as code, safe for several iterations at once:
 *
 *   1. fetch the loop's branch and reset the checkout onto it;
 *   2. ask scripts/loop-next.mjs what to do — it skips whatever another live
 *      iteration already holds, and stops once max_parallel claims are live;
 *   3. write `.loop/claims/<ID>.json` and commit `<ID>: claim`;
 *   4. push that commit as a plain fast-forward.
 *
 * Step 4 is the compare-and-swap. If another iteration pushed first, the
 * remote has moved, the push is refused, and this script goes back to step 1:
 * the selector now sees the other claim and picks something else (or answers
 * stop / wait). Nothing is ever force-pushed.
 *
 * It refuses to run on a dirty tree, because step 1 resets it.
 *
 * Exit codes: 0 claimed; 3 nothing to claim (the selector's stop or wait —
 * quote its reason and needs_human, as docs/LOOP.md §0 says); 2 error.
 *
 * Environment: LOOP_ROOT (checkout, default this repository), LOOP_REMOTE
 * (default origin), LOOP_BRANCH (default the loop's branch), LOOP_RUN_ID
 * (who is claiming; default host-pid-random), LOOP_NOW (fixed clock, for
 * tests), LOOP_CLAIM_RETRIES (default 10), LOOP_MAX_PARALELO (see claims.mjs).
 */
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { hostname } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claimPath } from './lib/claims.mjs';
import { LOOP_BRANCH } from './lib/roadmap.mjs';

const SCRIPTS = dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.LOOP_ROOT ?? join(SCRIPTS, '..');
const REMOTE = process.env.LOOP_REMOTE ?? 'origin';
const BRANCH = process.env.LOOP_BRANCH ?? LOOP_BRANCH;
const RUN_ID = process.env.LOOP_RUN_ID ?? `${hostname()}-${process.pid}-${randomBytes(3).toString('hex')}`;
const RETRIES = Number.parseInt(process.env.LOOP_CLAIM_RETRIES ?? '10', 10);
// A refused push means another iteration just moved the branch. Waiting a
// random moment before the next try keeps racers from colliding in lockstep.
const backoff = (attempt) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.floor(Math.random() * 250 * attempt));
const nowIso = () => (process.env.LOOP_NOW === undefined ? new Date() : new Date(Date.parse(process.env.LOOP_NOW))).toISOString();

const git = (...args) =>
  execFileSync('git', ['-C', ROOT, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

// What each selector action claims. `stop` and `wait` claim nothing.
const MODE_ID = { hardening: 'HARDENING', audit: 'AUDIT', plan: 'PLAN' };

function select() {
  const out = execFileSync('node', [join(SCRIPTS, 'loop-next.mjs'), '--json'], {
    // The owner's issues are for the firing's own `loop-next` call (§0), not
    // for every retry of the claim (M0-27).
    env: { ...process.env, LOOP_ROOT: ROOT, LOOP_ISSUES: 'off' },
    encoding: 'utf8',
  });
  return JSON.parse(out);
}

function done(code, result) {
  console.log(JSON.stringify(result, null, 2));
  process.exit(code);
}

if (git('status', '--porcelain') !== '') {
  done(2, { claimed: null, error: 'the working tree is not clean; commit or stash first (this script resets it onto the remote)' });
}

const tracking = `refs/remotes/${REMOTE}/${BRANCH}`;
let lastError = '';
for (let attempt = 1; attempt <= RETRIES; attempt++) {
  git('fetch', '-q', REMOTE, `+refs/heads/${BRANCH}:${tracking}`);
  git('checkout', '-q', '-B', BRANCH, tracking);
  git('reset', '-q', '--hard', tracking);

  const decision = select();
  const id = decision.action === 'item' || decision.action === 'split' ? decision.item : MODE_ID[decision.action];
  if (id === undefined) {
    done(3, { claimed: null, attempt, decision });
  }

  const claimedAt = nowIso();
  mkdirSync(join(ROOT, '.loop', 'claims'), { recursive: true });
  const rel = claimPath(id);
  writeFileSync(
    join(ROOT, rel),
    `${JSON.stringify({ item: id, action: decision.action, via: decision.via ?? null, claimed_at: claimedAt, claimed_by: RUN_ID }, null, 2)}\n`,
  );
  git('add', '--', rel);
  git('commit', '-q', '-m', `${id}: claim`, '-m', `claimed_by: ${RUN_ID}\nvia: ${decision.via ?? decision.action}`);

  try {
    git('push', '-q', REMOTE, `HEAD:refs/heads/${BRANCH}`);
  } catch (err) {
    // Lost the race (the remote moved), or the network blinked: either way,
    // start again from the remote's tip. The selector will see the winner.
    lastError = `${err.stderr ?? err.message}`.trim();
    backoff(attempt);
    continue;
  }
  done(0, { claimed: id, attempt, claimed_at: claimedAt, claimed_by: RUN_ID, decision });
}

git('reset', '-q', '--hard', tracking);
done(2, { claimed: null, error: `the claim push was refused ${RETRIES} time(s)`, last_error: lastError });
