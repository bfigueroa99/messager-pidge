import { useEffect, useRef, useState } from 'react';
import { inFlight, LISTING_HOLDS_MS } from '@pidge/flight-sim';

import type { City } from './cities';
import { toInFlightBird, type InFlightBird } from './in-flight';
import type { InFlightDeps } from './in-flight-deps';

/** A bird can fall while the screen is open. The clock cannot tell (INV-5);
 * only the database, by no longer listing it, can. */
const REFRESH_MS = LISTING_HOLDS_MS / 2;
const TICK_MS = 1000;

/** What the loft last answered, and when it was asked, by this device's clock. */
type Look =
  | { readonly state: 'loading' }
  | { readonly state: 'offline' }
  | { readonly state: 'ready'; readonly birds: readonly InFlightBird[]; readonly listedAtMs: number };

export type InFlightLoad =
  | { readonly state: 'loading' }
  | { readonly state: 'offline' }
  /** `birds` are the ones in the air at `nowMs`, the next to land first. */
  | { readonly state: 'ready'; readonly birds: readonly InFlightBird[]; readonly nowMs: number };

/**
 * The caller's birds in the air, looked up on arrival and once a minute after,
 * and gone over once a second (M5-02). Every screen that shows one gets it
 * from here, so none of them can disagree on whether it is still up: that is
 * the engine's `inFlight` and nobody else's to say.
 *
 * A look that fails later on changes nothing: what was in the air a minute ago
 * is a better answer than a blank screen.
 */
export function useInFlight(deps: InFlightDeps, cities: readonly City[], now: () => number): InFlightLoad {
  const [look, setLook] = useState<Look>({ state: 'loading' });
  const [nowMs, setNowMs] = useState(() => now());

  // Read through a ref, as `FlightCard` does, so an inline `now` never
  // restarts an interval before it has ticked.
  const nowRef = useRef(now);
  nowRef.current = now;

  useEffect(() => {
    const id = setInterval(() => setNowMs(nowRef.current()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let live = true;
    // Answers can come back in another order than they were asked for. One
    // older than what is on the screen is dropped; one that is merely slow is
    // not, or a connection slower than the refresh would never show anything.
    let asked = 0;
    let shown = 0;
    const ask = (): void => {
      asked += 1;
      const number = asked;
      const listedAtMs = nowRef.current();
      // The catch is after the then: a row that cannot be read is an
      // unreachable loft, never a screen that loads forever.
      deps
        .list()
        .then((rows) => {
          const birds = rows.map((row) => toInFlightBird(row, cities));
          if (!live || number < shown) return;
          shown = number;
          setLook({ state: 'ready', birds, listedAtMs });
        })
        .catch(() => {
          if (live) setLook((current) => (current.state === 'ready' ? current : { state: 'offline' }));
        });
    };
    ask();
    const id = setInterval(ask, REFRESH_MS);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [deps, cities]);

  if (look.state !== 'ready') return look;
  return { state: 'ready', birds: inFlight(look.birds, { listedAtMs: look.listedAtMs, nowMs }), nowMs };
}
