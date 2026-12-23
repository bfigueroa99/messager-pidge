import { APP_NAME } from '../config/app-name';
import { t, type Copy } from './copy/strings';

/** What each route shows, keyed as `useSegments().join('/')` names it. A new
 * file under `app/` needs a line here; `route-title.test.ts` reads the folder
 * and says so. */
const PAGE_TITLES: ReadonlyMap<string, Copy> = new Map<string, Copy>([
  ['atlas', { key: 'atlasTitle' }],
  ['blocking', { key: 'blockingTitle' }],
  ['columbarium', { key: 'columbariumTitle' }],
  ['compose', { key: 'composePageTitle' }],
  ['correspondents', { key: 'correspondentsTitle' }],
  ['delete-account', { key: 'deleteAccountTitle' }],
  ['flight-demo', { key: 'flightDemoPageTitle' }],
  ['flight/[id]', { key: 'flightPageTitle' }],
  ['in-flight', { key: 'inFlightTitle' }],
  ['invite', { key: 'inviteTitle' }],
  ['invite/[token]', { key: 'inviteTitle' }],
  ['letters', { key: 'lettersTitle' }],
  ['letters/[id]', { key: 'letterPageTitle' }],
  ['loft', { key: 'loftTitle' }],
  ['open-loft', { key: 'openLoftTitle' }],
  ['loft-picker', { key: 'loftPickerTitle' }],
  ['privacy', { key: 'privacyTitle' }],
]);

/** `[M5-10]` A page's title: what is on it, then whose it is, so that a row of
 * tabs can be told apart by their first words. The index is the app itself. */
export function routeTitle(route: string): string {
  const page = PAGE_TITLES.get(route);
  return page === undefined ? APP_NAME : `${t(page)} · ${APP_NAME}`;
}
