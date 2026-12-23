import { act, render, screen, within } from '@testing-library/react';

import { RELEASED_AT, UNNAMED_TO_ELI, WREN_TO_ANA } from '../../data/__fixtures__/in-flight';
import { CITIES } from '../../data/cities';
import { createFakeInFlightDeps, type InFlightDeps } from '../../data/in-flight-deps';
import type { SentFlightRow } from '../../data/sent-flight';
import type { SentFlightDeps } from '../../data/sent-flight-deps';
import { InFlightScreen } from './InFlightScreen';
import { SentFlightScreen } from './SentFlightScreen';

const HOUR = 3_600_000;
const MINUTE = 60_000;
const utc = () => 0;
/** A database that has not said what became of any bird. */
const UNTOLD: SentFlightDeps = { read: () => Promise.resolve(null) };

describe('SentFlightScreen', () => {
  async function open(deps: InFlightDeps, flightId = WREN_TO_ANA.id) {
    render(
      <SentFlightScreen
        deps={deps}
        flightId={flightId}
        cities={CITIES}
        ends={UNTOLD}
        now={() => RELEASED_AT + HOUR}
        offsetMinutesAt={utc}
        viewport={{ width: 390, height: 600 }}
        feedHeight={150}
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

  it('[M6-04] what it has flown over so far is under the card, by the clock of whoever is reading', async () => {
    await open(createFakeInFlightDeps([WREN_TO_ANA]));
    const [line] = within(screen.getByTestId('passage')).getAllByRole('listitem');
    expect(line!.textContent).toBe('4:12 PM — Released from Los Angeles, CA.');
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
          ends={UNTOLD}
          flightId={WREN_TO_ANA.id}
          cities={CITIES}
          now={now}
          offsetMinutesAt={utc}
          viewport={{ width: 390, height: 600 }}
          feedHeight={150}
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

describe('what became of the bird', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  const ARRIVES_AT = RELEASED_AT + 22 * HOUR;
  const FELL_AT = RELEASED_AT + 11 * HOUR;
  const { recipient_name, bird_name, origin_lat, origin_lon, dest_lat, dest_lon, departs_at, arrives_at } = WREN_TO_ANA;
  const PENDING: SentFlightRow = {
    ...{ recipient_name, bird_name, origin_lat, origin_lon, dest_lat, dest_lon, departs_at, arrives_at },
    outcome: 'pending',
    landed_at: null,
    died_at: null,
  };
  const ARRIVED: SentFlightRow = { ...PENDING, outcome: 'delivered', landed_at: arrives_at };
  const FELL: SentFlightRow = { ...PENDING, outcome: 'died', died_at: new Date(FELL_AT).toISOString() };

  /** Watched from `fromMs`; the bird is in the air until `atMs`. */
  function watch(atMs: number, answer: () => Promise<SentFlightRow | null>, fromMs = atMs + MINUTE) {
    let nowMs = fromMs;
    const read = jest.fn(answer);
    render(
      <SentFlightScreen
        deps={{ list: () => Promise.resolve(nowMs < atMs ? [WREN_TO_ANA] : []) }}
        ends={{ read }}
        flightId={WREN_TO_ANA.id}
        cities={CITIES}
        now={() => nowMs}
        offsetMinutesAt={utc}
        viewport={{ width: 390, height: 600 }}
        feedHeight={150}
      />,
    );
    const pass = async (ms: number) => {
      nowMs += ms;
      // What is asked is asked within three minutes; the rest of the day is the clock's.
      await act(async () => {
        await jest.advanceTimersByTimeAsync(Math.min(ms, 3 * MINUTE));
      });
    };
    return { read, pass };
  }
  const said = () => screen.getByTestId('sent-flight-screen').textContent;

  it('[M6-03] a bird that arrived says so, and when', async () => {
    const { read, pass } = watch(ARRIVES_AT, () => Promise.resolve(ARRIVED), ARRIVES_AT - HOUR);
    await pass(0);
    expect(screen.getByTestId('flight-map')).toBeTruthy();
    expect(read).not.toHaveBeenCalled();
    await pass(HOUR + 3 * MINUTE);
    expect(said()).toBe('Wren reached Ana at 2:12 PM.');
    // It is known now, and is not asked again; the day is named once it is another.
    const asked = read.mock.calls.length;
    await pass(24 * HOUR);
    expect(read).toHaveBeenCalledTimes(asked);
    expect(said()).toBe('Wren reached Ana at 2:12 PM yesterday.');
  });

  it('[M6-03] a bird that fell is told of in the words of §5, with its place and time', async () => {
    const { pass } = watch(FELL_AT, () => Promise.resolve(FELL));
    await pass(0);
    expect(said()).toMatch(/^Wren did not arrive\. Taken near [A-Z][^,]+, [A-Z][^,]+, at 3:12 AM\. The note was not recovered\.$/);
    expect(screen.queryAllByRole('button')).toEqual([]);
  });

  it('[M6-03] until the database says which, neither is said, and then it is without being asked', async () => {
    let row: SentFlightRow | Error = new Error('down');
    const { pass } = watch(ARRIVES_AT, () => (row instanceof Error ? Promise.reject(row) : Promise.resolve(row)));
    await pass(0);
    expect(said()).toBe('This bird is no longer in the air.');
    row = PENDING;
    await pass(MINUTE);
    expect(said()).toBe('This bird is no longer in the air.');
    row = ARRIVED;
    await pass(MINUTE);
    expect(said()).toBe('Wren reached Ana at 2:12 PM.');
  });

  it('[M1-20] asked ten times before the database has settled it, the page says nothing of how it ended', async () => {
    const { read, pass } = watch(ARRIVES_AT, () => Promise.resolve(PENDING));
    await pass(0);
    while (read.mock.calls.length < 10) {
      await pass(15_000);
      expect(said()).toBe('This bird is no longer in the air.');
    }
  });

  it('[M1-22] a lost bird is told of without its letter, even if the answer carried one', async () => {
    const { pass } = watch(FELL_AT, () => Promise.resolve({ ...FELL, body: 'the note itself' }));
    await pass(0);
    expect(said()).toContain('Wren did not arrive. Taken near ');
    expect(document.body.textContent).not.toContain('the note itself');
  });

  it('[M6-03] a row that does not say when, or where, is not told of', async () => {
    let row: SentFlightRow = { ...ARRIVED, landed_at: null };
    const { pass } = watch(ARRIVES_AT, () => Promise.resolve(row));
    await pass(0);
    expect(said()).toBe('This bird is no longer in the air.');
    row = { ...FELL, died_at: null };
    await pass(MINUTE);
    expect(said()).toBe('This bird is no longer in the air.');
  });
});
