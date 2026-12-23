/**
 * The declared test count gate:tests ratchets on, shared with
 * `scripts/loop-land.mjs` so the floor an iteration lands with is computed the
 * same way the gate checks it.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage', '.expo']);

/** Every `*.test.ts(x)` under `dir`, skipping build and dependency folders. */
export function testFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) testFiles(full, out);
    else if (/\.test\.tsx?$/.test(entry)) out.push(full);
  }
  return out;
}

/** `it(` / `test(` at the start of a line, the count gate:tests compares to the floor. */
export function declaredTests(src) {
  return (src.match(/^\s*(?:it|test)\s*\(/gm) ?? []).length;
}

export function countDeclaredTests(root) {
  return testFiles(root).reduce((n, f) => n + declaredTests(readFileSync(f, 'utf8')), 0);
}
