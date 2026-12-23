import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const DIST = join(ROOT, 'apps', 'mobile', 'dist');
const MEASURE_WEB_SCRIPT = join(__dirname, 'scripts', 'measure-web.mjs');

interface WebView {
  readonly route: string;
  readonly width: number;
  readonly height: number;
  readonly testIds?: readonly string[];
}

interface Measured {
  readonly route: string;
  readonly title: string;
  readonly boxes: Record<
    string,
    { readonly top: number; readonly bottom: number; readonly left: number; readonly right: number }
  >;
}

/** What a real Chromium shows for each exported route. */
function measure(views: readonly WebView[]): Measured[] {
  return JSON.parse(
    execFileSync(process.execPath, [MEASURE_WEB_SCRIPT], { input: JSON.stringify(views), encoding: 'utf8' }),
  ) as Measured[];
}

/**
 * The web bundle is not a nice-to-have here: this container has no simulator,
 * so the browser is the only way any agent will ever see this app (M0-08). A
 * broken export means the UI goes unverifiable, silently. It is worth the
 * ~30 seconds this costs.
 */
describe('the app exports for the web', () => {
  it(
    '[M0-07] `expo export -p web` produces a bundle without error',
    () => {
      rmSync(DIST, { recursive: true, force: true });

      execFileSync('pnpm', ['--filter', 'mobile', 'run', 'export:web'], {
        cwd: ROOT,
        stdio: 'pipe',
        env: { ...process.env, CI: '1' },
      });

      expect(existsSync(join(DIST, 'index.html'))).toBe(true);
      const bundles = readdirSync(join(DIST, '_expo', 'static', 'js', 'web'));
      expect(bundles.some((f) => f.endsWith('.js'))).toBe(true);
    },
    // Includes headroom for export-web.mjs's own up-to-180s wait on the
    // cross-process lock it shares with scripts/shot.mjs (see
    // scripts/lib/file-lock.mjs), on top of the export itself.
    400_000,
  );

  // Reuses the export the test above just produced — `it`s in one describe
  // run in declaration order in a single process, so this is never racing a
  // second `expo export`. tests/shot.test.ts used to run its own second
  // export for this, and it raced this test's when Jest scheduled both
  // files' heavy work at the same moment: confirmed directly, forcing both
  // files onto two workers reproduced a `[data-testid="ready"]` timeout three
  // times running (the Metro dev server that same test also starts was
  // starved of CPU by a concurrent full production bundle+minify).
  it('[M0-08] the exported production web bundle contains no _dev route', () => {
    expect(existsSync(join(DIST, '_dev'))).toBe(false);
    // The dev route file itself must have survived the export unmoved, or
    // `expo start --web` would break for the next agent who wants to see it.
    expect(existsSync(join(ROOT, 'apps', 'mobile', 'app', '_dev', '[story].tsx'))).toBe(true);
  });

  // Reuses the export above, like the _dev check.
  it(
    '[M5-01] the title, the time left and the distance are on the screen, on a phone and on a desktop',
    () => {
      const views = [
        { route: '/flight-demo', width: 390, height: 844, testIds: ['flight-map', 'flight-title', 'flight-card'] },
        { route: '/flight-demo', width: 320, height: 568, testIds: ['flight-map', 'flight-title', 'flight-card'] },
        { route: '/flight-demo', width: 1280, height: 800, testIds: ['flight-map', 'flight-title', 'flight-card'] },
        // A phone on its side, and WCAG 1.4.10's own reflow size.
        { route: '/flight-demo', width: 844, height: 390, testIds: ['flight-map', 'flight-title', 'flight-card'] },
        { route: '/flight-demo', width: 320, height: 256, testIds: ['flight-map', 'flight-title', 'flight-card'] },
      ];
      measure(views).forEach(({ boxes }, i) => {
        const { width, height } = views[i]!;
        const size = `${width}x${height}`;
        const card = boxes['flight-card']!;
        const title = boxes['flight-title']!;
        expect(`${size}: card ends at or above ${height}: ${card.bottom <= height}`).toBe(
          `${size}: card ends at or above ${height}: true`,
        );
        expect(`${size}: title starts inside: ${title.top >= 0}`).toBe(`${size}: title starts inside: true`);
        // The chart gave up the room; it did not slide under the card.
        expect(boxes['flight-map']!.bottom).toBeLessThanOrEqual(title.top + 0.5);
      });
    },
    120_000,
  );

  it(
    '[M6-04] the feed is on the screen whole, under the card, and its latest line at least',
    () => {
      const testIds = ['flight-map', 'flight-card', 'passage'];
      const views = [
        { route: '/flight-demo', width: 390, height: 844, testIds },
        { route: '/flight-demo', width: 320, height: 568, testIds },
        { route: '/flight-demo', width: 1280, height: 800, testIds },
        { route: '/flight-demo', width: 844, height: 390, testIds },
      ];
      measure(views).forEach(({ boxes }, i) => {
        const feed = boxes['passage']!;
        expect(feed.top).toBeGreaterThanOrEqual(boxes['flight-card']!.bottom - 0.5);
        expect(feed.bottom).toBeLessThanOrEqual(views[i]!.height + 0.5);
        expect(feed.bottom - feed.top).toBeGreaterThanOrEqual(20);
      });
    },
    120_000,
  );

  // Reuses the export above. A route from north to south is the one that fills
  // the chart's height, so it is the one that shows a chart drawn for a taller
  // box than it was given: its lower end slides out of sight.
  it(
    '[M5-01] both ends of a north-south route are on the chart, by name, on a phone and on a desktop',
    () => {
      const testIds = ['flight-map', 'flight-map-origin', 'flight-map-destination'];
      const views = [
        { route: '/flight-demo?route=south', width: 390, height: 844, testIds },
        { route: '/flight-demo?route=south', width: 320, height: 568, testIds },
        { route: '/flight-demo?route=south', width: 1280, height: 800, testIds },
        // A phone on its side, and a small one.
        { route: '/flight-demo?route=south', width: 844, height: 390, testIds },
        { route: '/flight-demo?route=south', width: 568, height: 320, testIds },
      ];
      const outside = measure(views).flatMap(({ boxes }, i) => {
        const chart = boxes['flight-map']!;
        const origin = boxes['flight-map-origin']!;
        const destination = boxes['flight-map-destination']!;
        // It does run from north to south, or this proves nothing.
        expect(destination.top - origin.bottom).toBeGreaterThan((chart.bottom - chart.top) / 4);
        return Object.entries({ origin, destination })
          .filter(
            ([, end]) =>
              end.top < chart.top || end.bottom > chart.bottom || end.left < chart.left || end.right > chart.right,
          )
          .map(([end]) => `${views[i]!.width}x${views[i]!.height}: ${end}`);
      });
      expect(outside).toEqual([]);
    },
    120_000,
  );

  // Reuses the export above. WCAG 2.4.2: a tab, a bookmark and a screen reader
  // all name a page by this and nothing else.
  it(
    '[M5-10] every page of the app is exported with a title, in the file itself and once it is running',
    () => {
      // expo-router adds these two itself, outside this app's root layout.
      const notOurs = ['+not-found.html', '_sitemap.html'];
      const pages = readdirSync(DIST, { recursive: true, encoding: 'utf8' }).filter(
        (file) => file.endsWith('.html') && !notOurs.includes(file),
      );
      expect(pages).toContain('compose.html');
      const untitled = pages.filter(
        (page) => !/<title[^>]*>[^<]+<\/title>/.test(readFileSync(join(DIST, page), 'utf8')),
      );
      expect(untitled).toEqual([]);

      const phone = { width: 390, height: 844 };
      const { name } = JSON.parse(
        readFileSync(join(ROOT, 'apps', 'mobile', 'src', 'config', 'app-name.json'), 'utf8'),
      ) as { name: string };
      const titles = measure([
        { route: '/', ...phone },
        { route: '/compose', ...phone },
        { route: '/in-flight', ...phone },
        { route: '/invite', ...phone },
      ]).map(({ title }) => title);
      expect(titles).toEqual([name, `Write a note · ${name}`, `In the air · ${name}`, `Invite someone · ${name}`]);
    },
    120_000,
  );
});
