#!/usr/bin/env node
/**
 * Opens exported routes in a real Chromium and reports what a person would
 * have on screen: the document title, where the marked elements sit, and
 * whether anything overflows. jsdom has no layout, so "the time left is on
 * the screen" can only be checked here (M5-01).
 *
 * stdin: `[{ route, width, height, testIds }]`. stdout: one result per entry,
 * in order. Serves `apps/mobile/dist` from this process; nothing leaves the
 * machine.
 */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import { chromium } from 'playwright';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'apps', 'mobile', 'dist');
// Same preference as scripts/shot.mjs: the image's own build when present.
const PREINSTALLED_CHROMIUM = '/opt/pw-browsers/chromium';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };

/** `/compose` is exported as `compose.html`. */
function fileFor(url) {
  const path = normalize(decodeURIComponent(new URL(url, 'http://localhost').pathname));
  const candidates = [path, `${path}.html`, join(path, 'index.html')].map((p) => join(DIST, p));
  return candidates.find((p) => p.startsWith(DIST) && existsSync(p) && statSync(p).isFile());
}

const server = createServer((req, res) => {
  const file = fileFor(req.url ?? '/');
  if (file === undefined) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

const browser = await chromium.launch({
  executablePath: existsSync(PREINSTALLED_CHROMIUM) ? PREINSTALLED_CHROMIUM : undefined,
});
try {
  const results = [];
  for (const { route, width, height, testIds = [] } of JSON.parse(readFileSync(0, 'utf8'))) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(`http://127.0.0.1:${server.address().port}${route}`, { waitUntil: 'load' });
    const boxes = {};
    for (const id of testIds) {
      const element = page.locator(`[data-testid="${id}"]`).first();
      await element.waitFor({ timeout: 30_000 });
      const box = await element.boundingBox();
      boxes[id] = box === null ? null : { top: box.y, bottom: box.y + box.height };
    }
    results.push({ route, title: await page.title(), boxes });
    await page.close();
  }
  process.stdout.write(JSON.stringify(results));
} finally {
  await browser.close();
  server.close();
}
