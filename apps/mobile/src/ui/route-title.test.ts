import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { APP_NAME } from '../config/app-name';
import { routeTitle } from './route-title';

const APP = join(__dirname, '..', '..', 'app');

/** Every page a person can open, as `useSegments().join('/')` names it. */
const ROUTES = readdirSync(APP, { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.tsx') && !file.startsWith('_'))
  .map((file) => file.replace(/\.tsx$/, '').replace(/(^|\/)index$/, ''));

describe('the title of each page', () => {
  it('[M5-10] every route is titled for what is on it, then for the app', () => {
    expect(ROUTES.length).toBeGreaterThanOrEqual(10);
    const untitled = ROUTES.filter((route) => route !== '' && routeTitle(route) === APP_NAME);
    expect(untitled).toEqual([]);
    for (const route of ROUTES) expect(routeTitle(route).endsWith(APP_NAME)).toBe(true);
    expect(routeTitle('')).toBe(APP_NAME);
  });

  it('[M5-10] no two pages share a title, but for the two ways into an invite', () => {
    const titles = ROUTES.filter((route) => route !== 'invite/[token]').map(routeTitle);
    expect(new Set(titles).size).toBe(titles.length);
    expect(routeTitle('invite/[token]')).toBe(routeTitle('invite'));
  });

  it('[M5-10] a page nobody titled still carries the name of the app', () => {
    expect(routeTitle('a-page-added-tomorrow')).toBe(APP_NAME);
    expect(routeTitle('constructor')).toBe(APP_NAME);
  });
});
