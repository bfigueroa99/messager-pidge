import { act, render, screen } from '@testing-library/react';

import { RELEASED_AT, UNNAMED_TO_ELI, WREN_TO_ANA } from '../../data/__fixtures__/in-flight';
import { CITIES } from '../../data/cities';
import { createFakeInFlightDeps, type InFlightDeps } from '../../data/in-flight-deps';
import { InFlightScreen } from './InFlightScreen';
import { SentFlightScreen } from './SentFlightScreen';

const HOUR = 3_600_000;
const MINUTE = 60_000;

describe('SentFlightScreen', () => {
  async function open(deps: InFlightDeps, flightId = WREN_TO_ANA.id) {
    render(
      <SentFlightScreen
        deps={deps}
        flightId={flightId}
        cities={CITIES}
        now={() => RELEASED_AT + HOUR}
        viewport={{ width: 390, height: 600 }}
      />,
    );
    await act(async () => undefined);
  }

  it('[M5-02] a released bird can be found again: its route, its time left and where it is', async () => {
    await open(createFakeInFlightDeps([WREN_TO_ANA]));
    expect(screen.getByTestId('flight-map')).toBeTruthy();
    expect(screen.getByText('Los Angeles → New York')).toBeTruthy();
    expect(screen.getByText('🕊 21h away')).toBeTruthy();
    // An hour out of Los Angeles there is no city on the list within reach.
    expect(screen.getByText(/^(Over|About \d+ mi from) .+\.$/)).toBeTruthy();
  });

  it.each([
    [WREN_TO_ANA.id, 'Los Angeles → New York'],
    [UNNAMED_TO_ELI.id, 'Los Angeles → Chicago'],
  ])('[M5-02] of several birds in the air, shows the one that was opened: %s', async (flightId, route) => {
    await open(createFakeInFlightDeps([WREN_TO_ANA, UNNAMED_TO_ELI]), flightId);
    expect(screen.getAllByText(/ → /).map((line) => line.textContent)).toEqual([route]);
  });

  it('[M5-02] a bird that is not in the air says only that, whatever became of it', async () => {
    await open(createFakeInFlightDeps([]));
    expect(screen.getByText('This bird is no longer in the air.')).toBeTruthy();
    expect(screen.queryByTestId('flight-map')).toBeNull();
  });

  it('[M5-02] an unreachable loft does not say the bird is gone', async () => {
    await open(createFakeInFlightDeps(new Error('down')));
    expect(screen.getByRole('alert').textContent).toBe('The loft cannot be reached.');
    expect(screen.queryByText('This bird is no longer in the air.')).toBeNull();
  });
});

/**
 * The list and the page about the same bird, side by side, on one clock and
 * with one loft behind them: whatever that loft answers and however wrong the
 * clock is, the two never contradict each other.
 */
describe('the list and the page of a flight', () => {
  const ARRIVES_AT = RELEASED_AT + 22 * HOUR;

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  /** What each of the two says of Wren, once a second, from just before the
   * arrival to `minutes` after it. */
  async function watch(list: (loftMs: number) => ReturnType<InFlightDeps['list']>, clockIsFastBy: number, minutes: number) {
    let loftMs = ARRIVES_AT - 90_000;
    const now = () => loftMs + clockIsFastBy;
    const deps: InFlightDeps = { list: () => list(loftMs) };
    render(
      <>
        <InFlightScreen deps={deps} cities={CITIES} now={now} onOpen={() => undefined} />
        <SentFlightScreen
          deps={deps}
          flightId={WREN_TO_ANA.id}
          cities={CITIES}
          now={now}
          viewport={{ width: 390, height: 600 }}
        />
      </>,
    );
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    const said: { readonly list: string; readonly page: string }[] = [];
    while (loftMs < ARRIVES_AT + minutes * MINUTE) {
      loftMs += 1000;
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1000);
      });
      const row = screen.queryByRole('button', { name: /^Wren, to Ana, / });
      const eta = screen.queryByText(/^🕊 /);
      said.push({
        list: row === null ? 'gone' : row.textContent!.replace('Wren, to Ana', ''),
        page: eta === null ? 'gone' : eta.textContent!.replace('🕊 ', ''),
      });
    }
    return said;
  }

  /** The loft as it is: lists the bird until it lands. */
  const loft = (loftMs: number) => Promise.resolve(loftMs < ARRIVES_AT ? [WREN_TO_ANA] : []);

  it.each([
    ['right', 0],
    ['two minutes fast', 2 * MINUTE],
    ['two minutes slow', -2 * MINUTE],
  ])('[M5-02] say the same of a bird on a clock that is %s', async (_, clockIsFastBy) => {
    const said = await watch(loft, clockIsFastBy, 3);
    expect(said.filter(({ list, page }) => list !== page)).toEqual([]);
    // In the air for the minute and a half the loft lists it, and then gone.
    expect(said.slice(0, 89).map(({ list }) => list)).not.toContain('gone');
    expect(said.at(-1)).toEqual({ list: 'gone', page: 'gone' });
  });

  it('[M5-02] neither says "arriving" for ever when the loft stops answering', async () => {
    let answered = false;
    const once = () => {
      // Both screens get their first answer, and nothing after it.
      if (answered) return Promise.reject(new Error('down'));
      return Promise.resolve([WREN_TO_ANA]);
    };
    const watching = watch(once, 0, 5);
    await Promise.resolve();
    answered = true;
    const said = await watching;
    expect(said.filter(({ list, page }) => list !== page)).toEqual([]);
    expect(said.map(({ page }) => page)).toContain('arriving');
    expect(said.at(-1)).toEqual({ list: 'gone', page: 'gone' });
    expect(screen.getByText('This bird is no longer in the air.')).toBeTruthy();
    expect(screen.getByText('No bird is in the air.')).toBeTruthy();
  });
});
