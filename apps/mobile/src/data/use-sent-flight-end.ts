import { useEffect, useState } from 'react';

import type { City } from './cities';
import { toSentFlightEnd, type SentFlightEnd } from './sent-flight';
import type { SentFlightDeps } from './sent-flight-deps';

/** The database settles what is due once a minute (0005), so sooner than this there is
 * little to hear. */
const ASK_AGAIN_MS = 15_000;

export type SentFlightEndLoad =
  /** Asked, and not answered yet. */
  | { readonly state: 'asking' }
  /** The answer was that it is not settled, or there was none. It is asked again. */
  | { readonly state: 'untold' }
  | { readonly state: 'told'; readonly value: SentFlightEnd };

/** `[M6-03]` What became of a bird, asked for from when it is `gone` until it is told. */
export function useSentFlightEnd(
  deps: SentFlightDeps,
  flightId: string,
  cities: readonly City[],
  gone: boolean,
): SentFlightEndLoad {
  const [load, setLoad] = useState<SentFlightEndLoad>({ state: 'asking' });

  useEffect(() => {
    if (!gone) return undefined;
    let live = true;
    setLoad({ state: 'asking' });
    const untold = (): void => setLoad((now) => (now.state === 'told' ? now : { state: 'untold' }));
    const ask = (): void => {
      deps
        .read(flightId)
        .then((row) => {
          if (!live) return;
          const end = row === null ? null : toSentFlightEnd(row, cities);
          if (end === null) return untold();
          clearInterval(id);
          setLoad({ state: 'told', value: end });
        })
        .catch(() => {
          if (live) untold();
        });
    };
    const id = setInterval(ask, ASK_AGAIN_MS);
    ask();
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [deps, flightId, cities, gone]);

  return load;
}
