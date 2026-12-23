import { act, render } from '@testing-library/react';
import { AppState, type AppStateStatus } from 'react-native';
import { flightStateAt, planFlight } from '@pidge/flight-sim';

import { createClockDeps } from './clock-deps';
import { createLoftTime, useLoftTime, type LoftTime } from './loft-time';

const HOUR = 3_600_000;
const DEPARTS = 1_800_000_000_000;
const FLIGHT = planFlight({
  origin: { lat: 34.0522, lon: -118.2437 },
  destination: { lat: 40.7128, lon: -74.006 },
  departsAtMs: DEPARTS,
  seed: 1,
}).pub;

/** A phone ahead of the loft by `aheadMs`, some hours into the flight. */
function phone(aheadMs: number) {
  const world = { trueMs: DEPARTS + 9 * HOUR, reachable: true, aheadMs };
  const deviceNow = () => world.trueMs + world.aheadMs;
  const time = createLoftTime(
    { ask: () => (world.reachable ? Promise.resolve(world.trueMs) : Promise.reject(new Error('down'))) },
    deviceNow,
  );
  const page = () => createClockDeps(deviceNow(), { realNow: deviceNow, offsetMs: time.offsetMs });
  return { world, deviceNow, time, page };
}

const at = (ms: number) => flightStateAt(FLIGHT, ms).position;

describe('the hour is the loft\'s', () => {
  it('[M7-01] a phone an hour fast or slow shows the bird where the loft has it', async () => {
    for (const ahead of [HOUR, -HOUR]) {
      const { world, time, page } = phone(ahead);
      expect(at(page().now())).not.toEqual(at(world.trueMs));
      await time.ask();
      const clock = page();
      expect(at(clock.now())).toEqual(at(world.trueMs));
      world.trueMs += HOUR;
      expect(at(clock.now())).toEqual(at(world.trueMs));
    }
  });

  it('[M7-01] with no answer the phone\'s own clock is used, and what was known is not forgotten', async () => {
    const { world, deviceNow, time, page } = phone(HOUR);
    world.reachable = false;
    await time.ask();
    expect(page().now()).toBe(deviceNow());

    world.reachable = true;
    await time.ask();
    world.reachable = false;
    await time.ask();
    expect(page().now()).toBe(world.trueMs);
  });

  it('[M7-01] a correction never moves a bird on the screen backwards', async () => {
    const { world, time, page } = phone(HOUR);
    const clock = page();
    const shown = [flightStateAt(FLIGHT, clock.now()).progress];
    await time.ask();
    for (let minutes = 0; minutes < 90; minutes += 10) {
      shown.push(flightStateAt(FLIGHT, clock.now()).progress);
      world.trueMs += 10 * 60_000;
    }
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    // It stood still for the hour it was ahead, and has flown on since.
    expect(clock.now()).toBe(world.trueMs);
    expect(shown.at(-1)).toBeGreaterThan(shown[0]!);
  });

  it('[M7-01] the loft is asked when the app opens and when it is opened again, and not after', () => {
    let heard: (state: AppStateStatus) => void = () => undefined;
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      heard = listener as typeof heard;
      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    const ask = jest.fn(() => Promise.resolve());
    const time: LoftTime = { offsetMs: () => 0, ask };
    function App() {
      useLoftTime(time);
      return null;
    }
    const { unmount } = render(<App />);
    expect(ask).toHaveBeenCalledTimes(1);
    act(() => heard('background'));
    expect(ask).toHaveBeenCalledTimes(1);
    act(() => heard('active'));
    expect(ask).toHaveBeenCalledTimes(2);
    unmount();
    expect(remove).toHaveBeenCalled();
    jest.restoreAllMocks();
  });
});
