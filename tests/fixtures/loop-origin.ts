import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

/**
 * A real git origin in a temp directory, for the tests that run the loop's own
 * scripts. Every remote is a bare repository under tmpdir, and
 * GIT_ALLOW_PROTOCOL keeps it that way: nothing here can reach the real origin.
 */

export const LOOP_BRANCH = 'claude/app-development-loop-szg7yj';

/** What git, and a script that calls git, runs with. */
export const GIT_ENV = { ...process.env, GIT_ALLOW_PROTOCOL: 'file', LOOP_MAX_PARALELO: '' };

export function git(cwd: string, ...args: string[]): string {
  return execFileSync(
    'git',
    ['-c', 'user.name=loop', '-c', 'user.email=loop@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', '-C', cwd, ...args],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: GIT_ENV },
  ).trim();
}

/** The block of one roadmap item that can be worked on. */
export const todo = (id: string, deps = 'none'): string =>
  `### [ ] ${id} — Fixture ${id}\n\n**Status:** todo · **Size:** S · **Depends on:** ${deps}\n\n---\n\n`;

export interface LoopOrigin {
  /** The temp directory that holds everything: the test removes it. */
  readonly root: string;
  readonly origin: string;
  /** The clone the first commit was made in, on the loop's branch. */
  readonly seed: string;
}

/** A bare origin whose loop branch holds one commit with `files` in it. */
export function createLoopOrigin(files: Readonly<Record<string, string>>): LoopOrigin {
  const root = mkdtempSync(join(tmpdir(), 'loop-origin-'));
  const origin = join(root, 'origin.git');
  const seed = join(root, 'seed');
  git(root, 'init', '--bare', '-q', origin);
  git(root, 'clone', '-q', origin, seed);
  git(seed, 'checkout', '-q', '-b', LOOP_BRANCH);
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(seed, path)), { recursive: true });
    writeFileSync(join(seed, path), contents);
  }
  git(seed, 'add', '-A');
  git(seed, 'commit', '-q', '-m', 'M0-01: bootstrap');
  git(seed, 'push', '-q', 'origin', LOOP_BRANCH);
  return { root, origin, seed };
}

/** What the claim and land scripts read, at iteration 10 with nothing due. */
export function loopFiles(roadmap: string, state: Readonly<Record<string, unknown>> = {}): Record<string, string> {
  const full = {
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
    branch: LOOP_BRANCH,
    budget: { max_iterations: 60, stop_after: '2030-01-01T00:00:00Z' },
    ...state,
  };
  return {
    '.loop/state.json': `${JSON.stringify(full, null, 2)}\n`,
    'ROADMAP.md': `# Roadmap\n\n${roadmap}`,
    'docs/QUESTIONS.md': '# Questions\n',
    'docs/PRODUCT.md': '# Loft\n\n## 7. The mechanics we add\n',
  };
}

/** `n` clones of the loop's branch, each with an author of its own: w1, w2, … */
export function cloneWorkers({ root, origin }: LoopOrigin, n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const dir = join(root, `w${i + 1}`);
    git(root, 'clone', '-q', '-b', LOOP_BRANCH, origin, dir);
    git(dir, 'config', 'user.name', `w${i + 1}`);
    git(dir, 'config', 'user.email', `w${i + 1}@example.invalid`);
    return dir;
  });
}
