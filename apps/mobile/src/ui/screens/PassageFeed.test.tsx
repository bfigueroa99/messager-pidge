import { act, render, screen } from '@testing-library/react';
import { dispatches } from '@pidge/flight-sim';

import { CITIES, toPlaces } from '../../data/cities';
import { FLIGHT, VIEWPORT } from './__fixtures__/la-to-nyc';
import { FlightScreen } from './FlightScreen';

const PLACES = toPlaces(CITIES);
const HOUR = 3_600_000;
const ALL = dispatches(FLIGHT, PLACES, FLIGHT.arrivesAtMs);

describe('the feed under the flight card', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  function open(startMs: number, offsetMinutesAt: (epochMs: number) => number = () => 0) {
    let nowMs = startMs;
    render(
      <FlightScreen
        flight={FLIGHT}
        originName="Los Angeles"
        destinationName="New York"
        places={PLACES}
        viewport={VIEWPORT}
        feed={{ offsetMinutesAt, height: 150 }}
        now={() => nowMs}
        reducedMotion={false}
      />,
    );
    return (ms: number, timersMs: number) => {
      nowMs += ms;
      act(() => {
        jest.advanceTimersByTime(timersMs);
      });
    };
  }
  const lines = () => screen.queryAllByRole('listitem').map((line) => line.textContent);

  it('[M6-04] the lines so far, the latest first, by the clock of whoever is reading', () => {
    // Released at 22:13 UTC on November 14, and read the next day.
    open(FLIGHT.departsAtMs + 8 * HOUR, () => -6 * 60);
    expect(ALL.length).toBeGreaterThan(3);
    const said = lines();
    expect(said.at(-1)).toBe('4:13 PM yesterday — Released from Los Angeles, CA.');
    expect(said).toHaveLength(ALL.filter(({ atMs }) => atMs <= FLIGHT.departsAtMs + 8 * HOUR).length);
    expect(said[0]).toMatch(/^\d+:\d\d [AP]M( yesterday)? — (Over|About \d+0 mi from) [^.]+\.$/);
    expect(said.join()).not.toMatch(/%|wind|Weather/);
    expect(screen.getByRole('region', { name: 'The flight so far' }).tabIndex).toBe(0);
  });

  it('[M6-04] a new line comes at its moment, on top, and not a second before', () => {
    const next = ALL[1]!;
    const pass = open(next.atMs - 2000);
    expect(lines()).toHaveLength(1);
    pass(1000, 1000);
    expect(lines()).toHaveLength(1);
    pass(1000, 1000);
    expect(lines()).toHaveLength(2);
    expect(lines()[0]).toContain(next.text);
  });

  it('[M6-04] is worked out once a second, however often the chart is drawn', () => {
    // Asked for each line and for now, every time the feed is worked out.
    const offset = jest.fn(() => 0);
    const pass = open(FLIGHT.departsAtMs + HOUR, offset);
    const once = offset.mock.calls.length;
    const marker = () => document.querySelector('circle')!.getAttribute('cx');
    const before = marker();
    pass(HOUR, 900);
    expect(marker()).not.toBe(before);
    expect(offset).toHaveBeenCalledTimes(once);
    pass(0, 100);
    expect(offset).toHaveBeenCalledTimes(2 * once);
  });

  it('[M6-04] before the release there is nothing to say, and no empty box in its place', () => {
    open(FLIGHT.departsAtMs - 1000);
    expect(screen.queryByTestId('passage')).toBeNull();
  });
});
