import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * `scripts/loop-claim.mjs` against a real git origin in a temp directory:
 * several iterations racing to claim at the same moment, as M0-19 allows.
 * Every remote here is a bare repository under tmpdir; the script is never
 * pointed at the real origin, and GIT_ALLOW_PROTOCOL keeps it that way.
 */

const SCRIPT = join(__dirname, '..', 'scripts', 'loop-claim.mjs');
const LOOP_BRANCH = 'claude/app-development-loop-szg7yj';

interface ClaimResult {
  claimed: string | null;
  attempt?: number;
  decision?: { action: string; reason: string };
}

function git(cwd: string, ...args: string[]): string {
  return execFileSync(
    'git',
    ['-c', 'user.name=loop', '-c', 'user.email=loop@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', '-C', cwd, ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, GIT_ALLOW_PROTOCOL: 'file' } },
  ).trim();
}

const todo = (id: string, deps = 'none'): string =>
  `### [ ] ${id} — Fixture ${id}\n\n**Status:** todo · **Size:** S · **Depends on:** ${deps}\n\n---\n\n`;

/** A bare origin whose loop branch holds `roadmap`, and `n` clones of it. */
function setup(roadmap: string, maxParallel: number, n: number): { root: string; origin: string; clones: string[] } {
  const root = mkdtempSync(join(tmpdir(), 'loop-claim-'));
  const origin = join(root, 'origin.git');
  const seed = join(root, 'seed');
  git(root, 'init', '--bare', '-q', origin);
  git(root, 'clone', '-q', origin, seed);
  git(seed, 'checkout', '-q', '-b', LOOP_BRANCH);
  mkdirSync(join(seed, '.loop'));
  mkdirSync(join(seed, 'docs'));
  const state = {
    version: 1,
    paused: false,
    iteration: 10,
    current_item: null,
    claimed_at: null,
    claimed_by: null,
    consecutive_failures: 0,
    last_hardening_iteration: 9,
    last_audit_iteration: 9,
    test_count_floor: 0,
    max_parallel: maxParallel,
    branch: LOOP_BRANCH,
    budget: { max_iterations: 60, stop_after: '2030-01-01T00:00:00Z' },
  };
  writeFileSync(join(seed, '.loop', 'state.json'), JSON.stringify(state, null, 2));
  writeFileSync(join(seed, 'ROADMAP.md'), `# Roadmap\n\n${roadmap}`);
  writeFileSync(join(seed, 'docs', 'QUESTIONS.md'), '# Questions\n');
  writeFileSync(join(seed, 'docs', 'PRODUCT.md'), '# Loft\n\n## 7. The mechanics we add\n');
  git(seed, 'add', '-A');
  git(seed, 'commit', '-q', '-m', 'M0-01: bootstrap');
  git(seed, 'push', '-q', 'origin', LOOP_BRANCH);
  const clones = Array.from({ length: n }, (_, i) => {
    const dir = join(root, `w${i + 1}`);
    git(root, 'clone', '-q', '-b', LOOP_BRANCH, origin, dir);
    git(dir, 'config', 'user.name', `w${i + 1}`);
    git(dir, 'config', 'user.email', `w${i + 1}@example.invalid`);
    return dir;
  });
  return { root, origin, clones };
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
              env: { ...process.env, GIT_ALLOW_PROTOCOL: 'file', LOOP_ROOT: dir, LOOP_RUN_ID: `w${i + 1}`, LOOP_MAX_PARALELO: '', LOOP_CLAIM_RETRIES: '10' },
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
