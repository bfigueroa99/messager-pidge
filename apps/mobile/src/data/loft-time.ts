import { useEffect } from 'react';
import { clockOffsetMs } from '@pidge/flight-sim';

import { notWired } from './not-wired';
import { onAppOpened } from './on-app-opened';

/** The hour by the loft's clock, in epoch milliseconds. Any answer of a server carries
 * one: the real one (M1-11) can read it off there. */
export interface LoftTimeDeps {
  ask(): Promise<number>;
}

const realLoftTimeDeps: LoftTimeDeps = { ask: notWired };

export interface LoftTime {
  /** What to add to this device's clock. Nothing, until the loft has said the hour. */
  readonly offsetMs: () => number;
  /** Never rejects: without an answer, what was known before stands. */
  readonly ask: () => Promise<void>;
}

export function createLoftTime(deps: LoftTimeDeps, deviceNow: () => number = Date.now): LoftTime {
  let offset = 0;
  return {
    offsetMs: () => offset,
    async ask() {
      const askedAtMs = deviceNow();
      try {
        const loftMs = await deps.ask();
        offset = clockOffsetMs({ askedAtMs, answeredAtMs: deviceNow(), loftMs }) ?? offset;
      } catch {
        // The loft cannot be reached, and whichever page needs it says so.
      }
    },
  };
}

/** The one for the whole app: a phone has one clock, whatever page is open. */
export const loftTime = createLoftTime(realLoftTimeDeps);

/** Asks when the app opens, and each time it is opened again: somebody who has just put
 * their clock right went out of the app to do it. */
export function useLoftTime(time: LoftTime = loftTime): void {
  useEffect(() => {
    void time.ask();
    return onAppOpened(() => void time.ask());
  }, [time]);
}
