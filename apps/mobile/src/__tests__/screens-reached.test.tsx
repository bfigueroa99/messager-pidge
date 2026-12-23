import { act, render, screen } from '@testing-library/react';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

import { createFakeLettersDeps } from '../data/letters-deps';
import { LetterScreen } from '../ui/screens/LetterScreen';

const MOBILE = join(__dirname, '..', '..');
const SCREENS = join(MOBILE, 'src', 'ui', 'screens');

/** The files of this app that `file` imports, as they are on disk. */
function importsOf(file: string): string[] {
  return [...readFileSync(file, 'utf8').matchAll(/from '(\.[^']+)'/g)].flatMap(([, path]) => {
    const target = join(dirname(file), path!);
    return [`${target}.tsx`, `${target}.ts`].filter(existsSync);
  });
}

/** Every route there is for a person: `_dev` is only for screenshots. */
const routes = readdirSync(join(MOBILE, 'app'), { recursive: true, encoding: 'utf8' })
  .filter((file) => file.endsWith('.tsx') && !file.startsWith('_dev'))
  .map((file) => join(MOBILE, 'app', file));

function reached(): Set<string> {
  const seen = new Set(routes);
  // A Set hands over what is added to it while it is being gone through.
  for (const file of seen) for (const next of importsOf(file)) seen.add(next);
  return seen;
}

describe('the screens there are', () => {
  it('[M7-04] every screen is reached from a route', () => {
    const seen = reached();
    const screens = readdirSync(SCREENS).filter((file) => file.endsWith('.tsx') && !file.includes('.test.'));
    expect(screens.length).toBeGreaterThan(15);
    expect(screens.filter((file) => !seen.has(join(SCREENS, file)))).toEqual([]);
  });

  it('[M7-04] no screen shows a recipient a bird that has not landed', async () => {
    // A bird in the air is drawn by one screen, and only two show it: the page of a
    // bird the reader sent (`supabase/tests/rls/sent-flight.test.ts`), and the demo's,
    // which is nobody's.
    const drawnBy = [...reached()].filter((file) => importsOf(file).includes(join(SCREENS, 'FlightScreen.tsx')));
    expect(drawnBy.map((file) => relative(MOBILE, file)).sort()).toEqual([
      join('app', 'flight-demo.tsx'),
      join('src', 'ui', 'screens', 'SentFlightScreen.tsx'),
    ]);

    // Whoever it is for, with its address in hand, is told what anybody else would be.
    render(<LetterScreen deps={createFakeLettersDeps([])} flightId="in-the-air" offsetMinutesAt={() => 0} />);
    await act(async () => undefined);
    expect(screen.getByTestId('letter-screen').textContent).toBe('This letter is not here.');
  });
});
