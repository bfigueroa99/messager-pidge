import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MOBILE = join(__dirname, '..', '..', '..');

function sources(directory: string): string[] {
  return readdirSync(join(MOBILE, directory), { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx') && !file.includes('.test.'))
    .map((file) => join(directory, file));
}

describe('the theme', () => {
  it('[M5-10] no route and no screen writes a colour or a type size of its own', () => {
    const files = [...sources('app'), ...sources('src')];
    expect(files.length).toBeGreaterThan(15);
    const loose = files.flatMap((file) =>
      readFileSync(join(MOBILE, file), 'utf8')
        .split('\n')
        .filter((line) => /['"`]#[\da-f]{3,8}['"`]|\brgba?\(|fontSize[:=]\s*\{?\d/i.test(line))
        .map((line) => `${file}: ${line.trim()}`),
    );
    expect(loose).toEqual([]);
  });
});
