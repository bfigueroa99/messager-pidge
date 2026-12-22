import { useEffect, useState } from 'react';

import type { City } from './cities';
import { toInFlightBird, type InFlightBird } from './in-flight';
import type { InFlightDeps } from './in-flight-deps';

/** A bird can fall while the screen is open. The clock cannot tell (INV-5);
 * only the database, by no longer listing it, can. */
const REFRESH_MS = 60_000;

export type InFlightLoad =
  | { readonly state: 'loading' }
  | { readonly state: 'offline' }
  | { readonly state: 'ready'; readonly birds: readonly InFlightBird[] };

/**
 * The caller's birds in the air, looked up on arrival and once a minute after
 * (M5-02). A look that fails later on changes nothing: what was in the air a
 * minute ago is a better answer than a blank screen.
 */
export function useInFlight(deps: InFlightDeps, cities: readonly City[]): InFlightLoad {
  const [load, setLoad] = useState<InFlightLoad>({ state: 'loading' });

  useEffect(() => {
    let live = true;
    const look = (): void => {
      // The catch is after the then: a row that cannot be read is an
      // unreachable loft, never a screen that loads forever.
      deps
        .list()
        .then((rows) => {
          const birds = rows.map((row) => toInFlightBird(row, cities));
          if (live) setLoad({ state: 'ready', birds });
        })
        .catch(() => {
          if (live) setLoad((current) => (current.state === 'ready' ? current : { state: 'offline' }));
        });
    };
    look();
    const id = setInterval(look, REFRESH_MS);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [deps, cities]);

  return load;
}
