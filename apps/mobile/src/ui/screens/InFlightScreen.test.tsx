import { act, fireEvent, render, screen } from '@testing-library/react';

import { RELEASED_AT, UNNAMED_TO_ELI, WREN_TO_ANA } from '../../data/__fixtures__/in-flight';
import { CITIES } from '../../data/cities';
import { createFakeInFlightDeps, type InFlightDeps } from '../../data/in-flight-deps';
import { InFlightScreen } from './InFlightScreen';

const HOUR = 3_600_000;
const MINUTE = 60_000;

describe('InFlightScreen', () => {
  let nowMs = RELEASED_AT + HOUR;
  const now = () => nowMs;

  beforeEach(() => {
    jest.useFakeTimers();
    nowMs = RELEASED_AT + HOUR;
  });
  afterEach(() => jest.useRealTimers());

  async function open(deps: InFlightDeps, onOpen: (id: string) => void = () => undefined) {
    const view = render(<InFlightScreen deps={deps} cities={CITIES} now={now} onOpen={onOpen} />);
    await act(async () => {
      await jest.advanceTimersByTimeAsync(0);
    });
    return view;
  }

  /** Lets time pass, for the clock and for the timers alike. */
  async function pass(ms: number) {
    nowMs += ms;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(ms);
    });
  }

  it('[M5-02] lists every bird the person has in the air, who it is for and the time it has left', async () => {
    await open(createFakeInFlightDeps([WREN_TO_ANA, UNNAMED_TO_ELI]));
    expect(screen.getByText('In the air')).toBeTruthy();
    expect(screen.getAllByRole('button').map((row) => row.getAttribute('aria-label'))).toEqual([
      'To Eli, 15 hours away.',
      'Wren, to Ana, 21 hours away.',
    ]);
    expect(screen.getByText('Wren, to Ana')).toBeTruthy();
    expect(screen.getByText('21h away')).toBeTruthy();
  });

  it('[M5-02] opening a bird goes to that bird', async () => {
    const onOpen = jest.fn();
    await open(createFakeInFlightDeps([WREN_TO_ANA, UNNAMED_TO_ELI]), onOpen);
    fireEvent.click(screen.getByText('Wren, to Ana'));
    expect(onOpen).toHaveBeenCalledWith('flight-wren');
  });

  it('[M5-02] the time left goes on counting, and a bird that has landed leaves the list', async () => {
    await open(createFakeInFlightDeps([UNNAMED_TO_ELI]));
    await pass(MINUTE);
    expect(screen.getByText('14h 59m away')).toBeTruthy();
    // The phone was asleep: the clock moved on and no timer fired.
    nowMs += 15 * HOUR;
    await pass(1000);
    expect(screen.queryByText('To Eli')).toBeNull();
    expect(screen.getByText('No bird is in the air.')).toBeTruthy();
  });

  it('[M5-02] a bird the loft no longer lists leaves within a minute, and a missed look does not empty the list', async () => {
    const list = jest
      .fn<ReturnType<InFlightDeps['list']>, []>()
      .mockResolvedValueOnce([WREN_TO_ANA, UNNAMED_TO_ELI])
      .mockRejectedValueOnce(new Error('down'))
      .mockResolvedValue([UNNAMED_TO_ELI]);
    await open({ list });

    await pass(MINUTE);
    expect(screen.getByText('Wren, to Ana')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();

    await pass(MINUTE);
    expect(screen.queryByText('Wren, to Ana')).toBeNull();
    expect(screen.getByText('To Eli')).toBeTruthy();
  });

  it('[M5-02] on a phone whose clock runs fast, a bird the loft still lists is arriving, not gone', async () => {
    nowMs = RELEASED_AT + 22 * HOUR + 2 * MINUTE;
    const list = jest.fn<ReturnType<InFlightDeps['list']>, []>().mockResolvedValue([WREN_TO_ANA]);
    await open({ list });
    expect(screen.getByRole('button', { name: 'Wren, to Ana, arriving.' }).textContent).toBe('Wren, to Anaarriving');
    expect(screen.queryByText('No bird is in the air.')).toBeNull();

    // For as long as the loft says so, and no longer.
    await pass(3 * MINUTE);
    expect(screen.getByText('arriving')).toBeTruthy();
    list.mockResolvedValue([]);
    await pass(MINUTE);
    expect(screen.getByText('No bird is in the air.')).toBeTruthy();
  });

  it('[M5-02] an answer that comes late does not put back a bird a newer one had let go', async () => {
    let answerLate!: (rows: Awaited<ReturnType<InFlightDeps['list']>>) => void;
    const list = jest
      .fn<ReturnType<InFlightDeps['list']>, []>()
      .mockResolvedValueOnce([WREN_TO_ANA, UNNAMED_TO_ELI])
      .mockReturnValueOnce(new Promise((resolve) => (answerLate = resolve)))
      .mockResolvedValue([UNNAMED_TO_ELI]);
    await open({ list });
    await pass(MINUTE);
    await pass(MINUTE);
    expect(list).toHaveBeenCalledTimes(3);
    expect(screen.queryByText('Wren, to Ana')).toBeNull();

    answerLate([WREN_TO_ANA, UNNAMED_TO_ELI]);
    await pass(0);
    expect(screen.queryByText('Wren, to Ana')).toBeNull();
    expect(screen.getByText('To Eli')).toBeTruthy();
  });

  it('[M5-02] with nothing in the air it says so, and an unreachable loft never reads as that', async () => {
    const empty = await open(createFakeInFlightDeps([]));
    expect(screen.getByText('No bird is in the air.')).toBeTruthy();
    empty.unmount();

    await open(createFakeInFlightDeps(new Error('down')));
    expect(screen.getByRole('alert').textContent).toBe('The loft cannot be reached.');
    expect(screen.queryByText('No bird is in the air.')).toBeNull();
  });

  it('[M5-02] a row that cannot be read is an unreachable loft, not a screen that never loads', async () => {
    await open(createFakeInFlightDeps([{ ...WREN_TO_ANA, departs_at: 'not a time' }]));
    expect(screen.getByRole('alert').textContent).toBe('The loft cannot be reached.');
  });

  it('[M5-02] shows no count, percentage or speed', async () => {
    const { container } = await open(createFakeInFlightDeps([WREN_TO_ANA, UNNAMED_TO_ELI]));
    expect(container.textContent).not.toMatch(/%|mph|km\/h|178|\b2 birds/);
  });
});
