import { execFile } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { cloneWorkers, createLoopOrigin, git, GIT_ENV, LOOP_BRANCH, loopFiles, todo, type LoopOrigin } from './fixtures/loop-origin';

/**
 * `scripts/loop-land.mjs` against a real git origin in a temp directory: two
 * iterations, claimed side by side with `scripts/loop-claim.mjs`, landing at
 * the same moment. Every remote is a bare repository under tmpdir.
 */

const SCRIPTS = join(__dirname, '..', 'scripts');

interface Result {
  landed?: string | null;
  claimed?: string | null;
  iteration?: number;
  error?: string;
  conflicts?: string[];
}

function setup(n: number, stateOverrides: Record<string, unknown> = {}): LoopOrigin & { clones: string[] } {
  const at = createLoopOrigin({
    ...loopFiles(`${todo('M9-01')}${todo('M9-02')}${todo('M9-03')}`, {
      max_parallel: 3,
      last_outcome: 'bootstrap',
      consecutive_failures: 1,
      ...stateOverrides,
    }),
    'shared.txt': 'one line everyone edits\n',
  });
  return { ...at, clones: cloneWorkers(at, n) };
}

function run(script: string, dir: string, args: string[] = []): Promise<{ code: number; result: Result }> {
  return new Promise((resolve) => {
    execFile('node', [join(SCRIPTS, script), ...args], { encoding: 'utf8', env: { ...GIT_ENV, LOOP_ROOT: dir } }, (err, stdout) => {
      const code = err === null ? 0 : typeof err.code === 'number' ? err.code : 1;
      resolve({ code, result: JSON.parse(stdout) as Result });
    });
  });
}

/** Claim in `dir`, then commit that item as done plus a journal fragment. */
async function claimAndWork(dir: string, touch: (dir: string, id: string) => void = () => {}): Promise<string> {
  const { code, result } = await run('loop-claim.mjs', dir);
  expect(code).toBe(0);
  const id = result.claimed as string;
  const roadmap = readFileSync(join(dir, 'ROADMAP.md'), 'utf8').replace(`### [ ] ${id}`, `### [x] ${id}`).replace(
    new RegExp(`(${id} — Fixture ${id}\\n\\n\\*\\*Status:\\*\\*) todo`),
    '$1 done',
  );
  writeFileSync(join(dir, 'ROADMAP.md'), roadmap);
  mkdirSync(join(dir, 'docs', 'journal'), { recursive: true });
  writeFileSync(join(dir, 'docs', 'journal', `2026-12-11-${id}.md`), `## ${id}\n\n- **Surprises for the next agent:** none\n`);
  // What gate:tests' local ratchet does during verify: rewrite state.json.
  const state = JSON.parse(readFileSync(join(dir, '.loop', 'state.json'), 'utf8')) as Record<string, unknown>;
  writeFileSync(join(dir, '.loop', 'state.json'), `${JSON.stringify({ ...state, last_outcome: `${id} working` }, null, 2)}\n`);
  touch(dir, id);
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', `${id}: the fixture item`);
  return id;
}

const remoteState = (origin: string): Record<string, unknown> =>
  JSON.parse(git(origin, 'show', `${LOOP_BRANCH}:.loop/state.json`)) as Record<string, unknown>;

describe('loop-land: several iterations land at once', () => {
  const roots: string[] = [];
  afterAll(() => {
    for (const r of roots) rmSync(r, { recursive: true, force: true });
  });

  it('[M0-20] two iterations landing at the same moment both land, as iterations 11 and 12, by fast-forward only', async () => {
    const { root, origin, clones } = setup(2);
    roots.push(root);
    const ids = [await claimAndWork(clones[0]), await claimAndWork(clones[1])];
    expect(ids.sort()).toEqual(['M9-01', 'M9-02']);

    const results = await Promise.all(clones.map((dir) => run('loop-land.mjs', dir, ['--id', git(dir, 'log', '-1', '--format=%s').slice(0, 5), '--outcome', 'landed'])));
    expect(results.map((r) => r.code)).toEqual([0, 0]);
    expect(results.map((r) => r.result.iteration).sort()).toEqual([11, 12]);

    const state = remoteState(origin);
    expect(state.iteration).toBe(12);
    expect(state.consecutive_failures).toBe(0);
    expect(git(origin, 'ls-tree', '--name-only', LOOP_BRANCH, '.loop/claims/')).toBe('');
    expect(git(origin, 'ls-tree', '--name-only', LOOP_BRANCH, 'docs/journal/').split('\n').sort()).toEqual([
      'docs/journal/2026-12-11-M9-01.md',
      'docs/journal/2026-12-11-M9-02.md',
    ]);
    const roadmap = git(origin, 'show', `${LOOP_BRANCH}:ROADMAP.md`);
    expect(roadmap).toContain('### [x] M9-01');
    expect(roadmap).toContain('### [x] M9-02');
    expect(roadmap).toContain('### [ ] M9-03');
    expect(git(origin, 'rev-list', '--merges', '--count', LOOP_BRANCH)).toBe('0');
  });

  it('[M0-20] a conflict outside state.json is never forced: the later landing stops, names the file and keeps its commits', async () => {
    const { root, origin, clones } = setup(2);
    roots.push(root);
    const edit = (dir: string, id: string): void => writeFileSync(join(dir, 'shared.txt'), `${id} rewrote this line\n`);
    const first = await claimAndWork(clones[0], edit);
    const second = await claimAndWork(clones[1], edit);
    expect((await run('loop-land.mjs', clones[0], ['--id', first, '--outcome', 'landed'])).code).toBe(0);

    const before = git(clones[1], 'rev-parse', 'HEAD');
    const later = await run('loop-land.mjs', clones[1], ['--id', second, '--outcome', 'landed']);
    expect(later.code).toBe(2);
    expect(later.result.conflicts).toEqual(['shared.txt']);
    expect(git(clones[1], 'rev-parse', 'HEAD')).toBe(before);
    expect(git(clones[1], 'status', '--porcelain')).toBe('');
    expect(remoteState(origin).iteration).toBe(11);
  });

  it('[M0-20] a HARDENING landing records the iteration it ran as, raises the test floor and takes --state', async () => {
    const { root, origin, clones } = setup(1, { last_hardening_iteration: 3 });
    roots.push(root);
    const claim = await run('loop-claim.mjs', clones[0]);
    expect(claim.result.claimed).toBe('HARDENING');
    mkdirSync(join(clones[0], 'tests'));
    writeFileSync(join(clones[0], 'tests', 'a.test.ts'), "it('[M9-01] one', () => {});\nit('[M9-01] two', () => {});\n");
    git(clones[0], 'add', '-A');
    git(clones[0], 'commit', '-q', '-m', 'HARDEN: two tests');
    const landed = await run('loop-land.mjs', clones[0], ['--id', 'HARDENING', '--mode', 'hardening', '--outcome', 'hardened', '--state', '{"plan_exhausted_for":"abc"}']);
    expect(landed.code).toBe(0);
    const state = remoteState(origin);
    expect(state.iteration).toBe(11);
    expect(state.last_hardening_iteration).toBe(10);
    expect(state.test_count_floor).toBe(2);
    expect(state.plan_exhausted_for).toBe('abc');
    expect(state.last_outcome).toBe('hardened');
  });

  it('[M0-20] landing refuses work that was never claimed, and a --state that touches a person\'s switches', async () => {
    const { root, clones } = setup(1);
    roots.push(root);
    const unclaimed = await run('loop-land.mjs', clones[0], ['--id', 'M9-01', '--outcome', 'x']);
    expect(unclaimed.code).toBe(2);
    expect(unclaimed.result.error).toContain('loop-claim');
    const switches = await run('loop-land.mjs', clones[0], ['--id', 'M9-01', '--outcome', 'x', '--state', '{"paused":false}']);
    expect(switches.code).toBe(2);
    expect(switches.result.error).toContain('paused');
  });
});
