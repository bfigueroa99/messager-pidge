import { execFile } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { cloneWorkers, createLoopOrigin, git, GIT_ENV, LOOP_BRANCH, loopFiles, todo, type LoopOrigin } from './fixtures/loop-origin';

/**
 * `scripts/loop-claim.mjs` against a real git origin in a temp directory:
 * several iterations racing to claim at the same moment, as M0-19 allows.
 * Every remote here is a bare repository under tmpdir; the script is never
 * pointed at the real origin, and GIT_ALLOW_PROTOCOL keeps it that way.
 */

const SCRIPT = join(__dirname, '..', 'scripts', 'loop-claim.mjs');

interface ClaimResult {
  claimed: string | null;
  attempt?: number;
  decision?: { action: string; reason: string };
}

/** A bare origin whose loop branch holds `roadmap`, and `n` clones of it. */
function setup(roadmap: string, maxParallel: number, n: number): LoopOrigin & { clones: string[] } {
  const at = createLoopOrigin(loopFiles(roadmap, { max_parallel: maxParallel }));
  return { ...at, clones: cloneWorkers(at, n) };
}

/** Run loop-claim in every clone at once. */
function race(clones: string[]): Promise<Array<{ code: number; result: ClaimResult }>> {
  return Promise.all(
    clones.map(
      (dir, i) =>
        new Promise<{ code: number; result: ClaimResult }>((resolve) => {
          execFile(
            'node',
            [SCRIPT],
            {
              encoding: 'utf8',
              env: { ...GIT_ENV, LOOP_ROOT: dir, LOOP_RUN_ID: `w${i + 1}`, LOOP_CLAIM_RETRIES: '10' },
            },
            (err, stdout) => {
              const code = err === null ? 0 : typeof err.code === 'number' ? err.code : 1;
              resolve({ code, result: JSON.parse(stdout) as ClaimResult });
            },
          );
        }),
    ),
  );
}

const claimsOnRemote = (origin: string): string[] =>
  git(origin, 'ls-tree', '--name-only', LOOP_BRANCH, '.loop/claims/')
    .split('\n')
    .filter(Boolean)
    .map((p) => p.replace('.loop/claims/', '').replace('.json', ''))
    .sort();

describe('loop-claim: several iterations claim at once', () => {
  const roots: string[] = [];
  afterAll(() => {
    for (const r of roots) rmSync(r, { recursive: true, force: true });
  });

  it('[M0-19] three racing iterations with max_parallel 3 each land a different item, by fast-forward only', async () => {
    const { root, origin, clones } = setup(todo('M9-01') + todo('M9-02') + todo('M9-03') + todo('M9-04'), 3, 3);
    roots.push(root);
    const results = await race(clones);
    expect(results.map((r) => r.code)).toEqual([0, 0, 0]);
    const claimed = results.map((r) => r.result.claimed).sort();
    expect(claimed).toEqual(['M9-01', 'M9-02', 'M9-03']);
    expect(claimsOnRemote(origin)).toEqual(['M9-01', 'M9-02', 'M9-03']);
    // Linear history: bootstrap plus one claim commit each, nothing rewritten.
    const subjects = git(origin, 'log', '--format=%s', LOOP_BRANCH).split('\n');
    expect(subjects.filter((s) => s.endsWith(': claim')).length).toBe(3);
    expect(git(origin, 'rev-list', '--merges', '--count', LOOP_BRANCH)).toBe('0');
  });

  it('[M0-19] with max_parallel 1 exactly one of three racing iterations claims; the others stop without pushing', async () => {
    const { root, origin, clones } = setup(todo('M9-01') + todo('M9-02'), 1, 3);
    roots.push(root);
    const results = await race(clones);
    const winners = results.filter((r) => r.code === 0);
    expect(winners.length).toBe(1);
    for (const loser of results.filter((r) => r.code !== 0)) {
      expect(loser.code).toBe(3);
      expect(loser.result.decision?.action).toBe('stop');
    }
    expect(claimsOnRemote(origin)).toEqual([winners[0].result.claimed]);
  });

  it('[M0-19] two iterations racing for the only workable item: one claims it, the other waits', async () => {
    const { root, origin, clones } = setup(todo('M9-01') + todo('M9-02', 'M9-01'), 3, 2);
    roots.push(root);
    const results = await race(clones);
    expect(results.filter((r) => r.result.claimed === 'M9-01').length).toBe(1);
    const other = results.find((r) => r.result.claimed !== 'M9-01');
    expect(other?.code).toBe(3);
    expect(other?.result.decision?.action).toBe('wait');
    expect(claimsOnRemote(origin)).toEqual(['M9-01']);
  });

  it('[M0-19] a dirty working tree is refused before anything is reset', async () => {
    const { root, clones } = setup(todo('M9-01'), 1, 1);
    roots.push(root);
    writeFileSync(join(clones[0], 'ROADMAP.md'), 'uncommitted work');
    const [only] = await race(clones);
    expect(only.code).toBe(2);
    expect(readFileSync(join(clones[0], 'ROADMAP.md'), 'utf8')).toBe('uncommitted work');
    expect(existsSync(join(clones[0], '.loop', 'claims'))).toBe(false);
  });
});
