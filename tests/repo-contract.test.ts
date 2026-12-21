import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const read = (p: string): string => readFileSync(join(ROOT, p), 'utf8');

/**
 * Repo-level guards.
 *
 * These are cheap and they defend the two things a long autonomous build erodes
 * first: the purity of the engine, and the machinery that keeps the loop honest.
 */

describe('the engine stays pure and portable', () => {
  const SRC = join(ROOT, 'packages', 'flight-sim', 'src');

  const sourceFiles = (dir: string, out: string[] = []): string[] => {
    for (const entry of readdirSync(dir)) {
      const full = join(dir, entry);
      if (statSync(full).isDirectory()) sourceFiles(full, out);
      else if (entry.endsWith('.ts') && !entry.endsWith('.test.ts')) out.push(full);
    }
    return out;
  };

  it('[M0-01] flight-sim declares no dependencies of any kind', () => {
    // It runs in React Native, in a Deno Edge Function and in Jest. A single
    // dependency breaks one of those three, and we would not find out here.
    const pkg = JSON.parse(read('packages/flight-sim/package.json'));
    expect(pkg.dependencies).toBeUndefined();
    expect(pkg.peerDependencies).toBeUndefined();
  });

  it('[M0-01] no engine source file imports anything at all outside the engine', () => {
    for (const file of sourceFiles(SRC)) {
      const src = readFileSync(file, 'utf8');
      const imports = [...src.matchAll(/from\s+['"]([^'"]+)['"]/g)].map((m) => m[1]!);
      for (const spec of imports) {
        expect(spec.startsWith('.')).toBe(true);
      }
    }
  });

  it('[M0-01] no engine source file reads an ambient clock or an unseeded RNG', () => {
    // INV-3 and INV-4: position is derived from parameters, and a flight's fate
    // is reproducible from its seed forever.
    //
    // Comments are stripped first: several files legitimately *discuss*
    // Date.now() in explaining why they must not call it.
    const stripComments = (src: string): string =>
      src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

    for (const file of sourceFiles(SRC)) {
      const code = stripComments(readFileSync(file, 'utf8'));
      expect(code).not.toMatch(/Date\.now\(\)/);
      expect(code).not.toMatch(/Math\.random\(\)/);
      expect(code).not.toMatch(/new Date\(\)/);
    }
  });

  it('[M0-01] TypeScript strict mode is on and unchecked index access is off', () => {
    const tsconfig = JSON.parse(read('tsconfig.base.json'));
    expect(tsconfig.compilerOptions.strict).toBe(true);
    expect(tsconfig.compilerOptions.noUncheckedIndexedAccess).toBe(true);
  });

  it('[M0-01] .gitignore covers node_modules, so the Stop hook never jams', () => {
    // The session Stop hook blocks on untracked files. A missing .gitignore
    // would stall every single loop iteration.
    const ignore = read('.gitignore');
    for (const entry of ['node_modules/', 'coverage/', '.expo/', 'dist/']) {
      expect(ignore).toContain(entry);
    }
  });
});

describe('the loop machinery is present and well-formed', () => {
  it('[M0-06] every durable state file exists', () => {
    for (const file of [
      'docs/PRODUCT.md',
      'docs/LOOP.md',
      'docs/DECISIONS.md',
      'docs/JOURNAL.md',
      'docs/QUESTIONS.md',
      'ROADMAP.md',
      'CLAUDE.md',
      '.loop/state.json',
      'scripts/check-roadmap-tests.mjs',
      'scripts/check-test-count.mjs',
    ]) {
      expect(existsSync(join(ROOT, file))).toBe(true);
    }
  });

  it('[M0-06] state.json carries a kill switch and a hard budget', () => {
    const state = JSON.parse(read('.loop/state.json'));
    expect(typeof state.paused).toBe('boolean');
    expect(typeof state.iteration).toBe('number');
    expect(typeof state.budget.max_iterations).toBe('number');
    expect(typeof state.budget.stop_after).toBe('string');
    expect(Number.isNaN(Date.parse(state.budget.stop_after))).toBe(false);
  });

  it('[M0-06] verify runs both gates, so neither can be quietly dropped', () => {
    const pkg = JSON.parse(read('package.json'));
    expect(pkg.scripts.verify).toContain('gate:roadmap');
    expect(pkg.scripts.verify).toContain('gate:tests');
  });

  it('[M0-06] PRODUCT.md still forbids the three things agents drift toward', () => {
    // Fast paths, undo, and streaks. If someone softens the spec, this fails
    // and the change has to be argued for rather than slipped in.
    const product = read('docs/PRODUCT.md');
    expect(product).toMatch(/No speed\./);
    expect(product).toMatch(/No undo\./);
    expect(product).toMatch(/No streaks/);
  });
});

describe('the protocol points at things that exist', () => {
  const protocolFiles = ['docs/LOOP.md', '.claude/loop.md'];

  it('[M0-16] every script and pnpm command the protocol tells an iteration to run exists', () => {
    // An iteration that is told to run a script which is not there improvises,
    // and improvising is how the loop paused itself in iteration 43.
    const pkg = JSON.parse(read('package.json'));
    for (const file of protocolFiles) {
      const text = read(file);
      for (const [, script] of text.matchAll(/\b(scripts\/[\w./-]+\.mjs)\b/g)) {
        expect(`${file} → ${script}: ${existsSync(join(ROOT, script!))}`).toBe(`${file} → ${script}: true`);
      }
      for (const [, name] of text.matchAll(/pnpm run ([\w:-]+)/g)) {
        expect(`${file} → pnpm run ${name}: ${name! in pkg.scripts}`).toBe(`${file} → pnpm run ${name}: true`);
      }
    }
    expect(read('docs/LOOP.md')).toContain('node scripts/loop-next.mjs');
    expect(read('docs/LOOP.md')).toContain('node scripts/loop-orphans.mjs');
  });

  it('[M0-18] state.json names the same branch that LOOP.md and the Routine prompt sync to and push to', () => {
    // On 2026-09-08 an iteration that had been told to work on its session
    // branch rewrote this field to `claude/tender-thompson-jralin`. Had that
    // commit reached the loop's branch, every later firing would have synced
    // one branch and pushed to another.
    const branch = JSON.parse(read('.loop/state.json')).branch as string;
    // loop-orphans.mjs reads the constant, not state.json, for that reason.
    expect(read('scripts/lib/roadmap.mjs')).toContain(`export const LOOP_BRANCH = '${branch}';`);
    for (const file of protocolFiles) {
      const synced = [...read(file).matchAll(/git checkout -B (\S+) origin\/(\S+)/g)];
      expect(synced.length).toBeGreaterThan(0);
      for (const [, local, remote] of synced) {
        expect(local).toBe(branch);
        expect(remote).toBe(branch);
      }
      for (const [, target] of read(file).matchAll(/git push origin HEAD:([\w./-]+)/g)) {
        expect(target).toBe(branch);
      }
    }
  });
});

describe('a firing never touches a scheduled task', () => {
  it('[M0-23] neither the prompt nor the protocol tells a firing to touch a scheduled task, and the settings deny the tools that do', () => {
    // Until 2026-12-21 docs/LOOP.md §9 let a firing that met a spent budget
    // disable "the Routine". The budget had been spent since 2026-09-15, and
    // in a session opened by the turnos-loops rotation the only task in reach
    // is the rotation's, which fires every project of the account.
    for (const file of ['docs/LOOP.md', '.claude/loop.md']) {
      const hits = read(file).match(/\w*_trigger\b|send_later|Cron(?:Create|Delete)|enabled: false/g);
      expect(`${file}: ${hits === null ? 'clean' : hits.join(', ')}`).toBe(`${file}: clean`);
    }
    expect(read('docs/LOOP.md')).toContain('**The loop never creates, changes, disables or deletes a scheduled task**');
    expect(read('.claude/loop.md')).toContain('Never create, change, disable or delete a scheduled task');

    const deny = JSON.parse(read('.claude/settings.json')).permissions.deny as string[];
    for (const tool of ['create_trigger', 'update_trigger', 'delete_trigger', 'send_later']) {
      expect(deny).toContain(`mcp__claude-code-remote__${tool}`);
    }
  });
});

describe('a firing finds this checkout by its origin, wherever the session starts', () => {
  const GIT_ENV = { ...process.env, GIT_ALLOW_PROTOCOL: 'file', GIT_TERMINAL_PROMPT: '0' };
  const gitIn = (cwd: string, ...args: string[]): string =>
    execFileSync(
      'git',
      ['-c', 'user.name=loop', '-c', 'user.email=loop@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main', '-C', cwd, ...args],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: GIT_ENV },
    ).trim();

  /** The locate lines of a file: from `for d in "$PWD"` to the `--show-toplevel` line, unindented. */
  const locate = (file: string): string => {
    const lines = read(file).split('\n');
    const start = lines.findIndex((l) => l.trimStart().startsWith('for d in "$PWD"'));
    const end = lines.findIndex((l, i) => i > start && l.includes('rev-parse --show-toplevel'));
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    return lines
      .slice(start, end + 1)
      .filter((l) => !l.trimStart().startsWith('#'))
      .map((l) => l.trim())
      .join('\n');
  };

  /** The snippet with its fixed paths moved into a sandbox, so the test never reads this machine. */
  const sandboxed = (sb: string): string => {
    let script = locate('docs/LOOP.md');
    for (const [literal, replacement] of [
      ['https://github.com/bfigueroa99/messager-pidge.git', `file://${sb}/remote/bfigueroa99/messager-pidge.git`],
      ['/home/user/messager-pidge', `${sb}/home/user/messager-pidge`],
      ['/workspace/messager-pidge', `${sb}/workspace/messager-pidge`],
      ['find / ', `find ${sb} `],
    ]) {
      expect(script).toContain(literal);
      script = script.split(literal!).join(replacement!);
    }
    return script;
  };

  /**
   * Where the lines leave the session. `perLine` runs each in a shell of its
   * own, keeping only the directory, as a session does that splits a block
   * after a denial (the rule at the top of docs/LOOP.md).
   */
  const runFrom = (sb: string, cwd: string, perLine = false): string => {
    const shells = perLine ? sandboxed(sb).split('\n') : [sandboxed(sb)];
    let here = cwd;
    for (const script of shells) {
      const r = spawnSync('bash', ['-c', `${script}\npwd`], { cwd: here, env: { ...GIT_ENV, PWD: here }, encoding: 'utf8' });
      expect(r.status).toBe(0);
      here = r.stdout.trim().split('\n').pop()!;
    }
    return here;
  };

  /** A bare origin named like this repository, and the rotation's own checkout as a decoy. */
  function setup(): { sb: string; remote: string; decoy: string } {
    // realpath: `pwd` and `git rev-parse --show-toplevel` print the resolved path.
    const sb = realpathSync(mkdtempSync(join(tmpdir(), 'loop-locate-')));
    const remote = join(sb, 'remote', 'bfigueroa99', 'messager-pidge.git');
    mkdirSync(remote, { recursive: true });
    gitIn(remote, 'init', '--bare', '-q');
    const seed = join(sb, 'seed');
    gitIn(sb, 'clone', '-q', remote, seed);
    writeFileSync(join(seed, 'README.md'), 'loft\n');
    gitIn(seed, 'add', '-A');
    gitIn(seed, 'commit', '-q', '-m', 'M0-01: seed');
    gitIn(seed, 'push', '-q', 'origin', 'HEAD:main');
    rmSync(seed, { recursive: true, force: true });

    const decoy = join(sb, 'rotation', 'turnos-loops');
    mkdirSync(decoy, { recursive: true });
    gitIn(decoy, 'init', '-q');
    gitIn(decoy, 'commit', '-q', '--allow-empty', '-m', 'the rotation');
    gitIn(decoy, 'remote', 'add', 'origin', 'https://github.com/bfigueroa99/turnos-loops');
    return { sb, remote, decoy };
  }

  it('[M0-24] the prompt and the protocol carry the same locate lines, and the prompt stays under 2,500 bytes', () => {
    expect(locate('.claude/loop.md')).toBe(locate('docs/LOOP.md'));
    expect(Buffer.byteLength(read('.claude/loop.md'))).toBeLessThanOrEqual(2500);
  });

  it('[M0-24] from inside another repository, a clone elsewhere is found by its origin, a fork at the usual path is passed over, and the other repository is left alone', () => {
    const { sb, remote, decoy } = setup();
    try {
      const clone = join(sb, 'deep', 'checkouts', 'messager-pidge');
      gitIn(sb, 'clone', '-q', remote, clone);
      mkdirSync(join(clone, 'docs'));
      // A fork sitting where the protocol looks first.
      const fork = join(sb, 'home', 'user', 'messager-pidge');
      mkdirSync(fork, { recursive: true });
      gitIn(fork, 'init', '-q');
      gitIn(fork, 'remote', 'add', 'origin', 'https://github.com/someone/messager-pidge-fork.git');
      const decoyHead = gitIn(decoy, 'rev-parse', 'HEAD');

      expect(runFrom(sb, decoy)).toBe(clone);
      expect(runFrom(sb, decoy, true)).toBe(clone);
      expect(runFrom(sb, join(clone, 'docs'))).toBe(clone);
      expect(gitIn(decoy, 'rev-parse', 'HEAD')).toBe(decoyHead);
      expect(gitIn(decoy, 'remote', 'get-url', 'origin')).toBe('https://github.com/bfigueroa99/turnos-loops');
    } finally {
      rmSync(sb, { recursive: true, force: true });
    }
  });

  it('[M0-24] with no checkout anywhere, a fresh clone is made where the protocol expects it', () => {
    const { sb, decoy } = setup();
    try {
      const expected = join(sb, 'home', 'user', 'messager-pidge');

      expect(runFrom(sb, decoy, true)).toBe(expected);
      expect(existsSync(join(expected, 'README.md'))).toBe(true);
      // Once cloned, the next firing finds that clone instead of cloning again.
      expect(runFrom(sb, decoy)).toBe(expected);
    } finally {
      rmSync(sb, { recursive: true, force: true });
    }
  });
});
