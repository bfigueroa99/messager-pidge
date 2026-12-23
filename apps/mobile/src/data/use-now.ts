import { useEffect, useRef, useState } from 'react';

const TICK_MS = 1000;

/**
 * The time by `now`, looked at once a second: what is read with it is a clock and
 * not an animation (M1-04).
 *
 * The interval is made once and lives as long as the component. `now` is read
 * through a ref rather than depended on, so a caller passing an inline
 * `now={() => ...}` (a new function every render) never restarts it before its
 * second is up, which would freeze the clock.
 */
export function useNow(now: () => number): number {
  const [nowMs, setNowMs] = useState(() => now());
  const nowRef = useRef(now);
  nowRef.current = now;

  useEffect(() => {
    const id = setInterval(() => setNowMs(nowRef.current()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  return nowMs;
}
