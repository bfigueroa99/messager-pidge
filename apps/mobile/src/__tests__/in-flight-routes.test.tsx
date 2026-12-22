import { act, fireEvent, render, screen } from '@testing-library/react';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import SentFlightRoute from '../../app/flight/[id]';
import InFlightRoute from '../../app/in-flight';
import type { InFlightRow } from '../data/in-flight';
import { UNNAMED_TO_ELI, WREN_TO_ANA } from '../data/__fixtures__/in-flight';
import { realInFlightDeps } from '../data/in-flight-deps';

let mockParams: Record<string, string> = {};
const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockParams,
}));

const HOUR = 3_600_000;

/** In the air now, by the real clock these routes read. */
function released(row: InFlightRow, hoursLeft: number): InFlightRow {
  return {
    ...row,
    departs_at: new Date(Date.now() - 5 * HOUR).toISOString(),
    arrives_at: new Date(Date.now() + hoursLeft * HOUR).toISOString(),
  };
}

describe('from the list to a flight', () => {
  afterEach(() => jest.restoreAllMocks());

  it('[M5-02] the bird pressed in the list is the one its page shows', async () => {
    jest
      .spyOn(realInFlightDeps, 'list')
      .mockResolvedValue([released(UNNAMED_TO_ELI, 3), released(WREN_TO_ANA, 9)]);

    const list = render(<InFlightRoute />);
    fireEvent.click(await screen.findByText('Wren, to Ana'));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    const { pathname, params } = mockRouter.push.mock.calls[0]![0] as {
      pathname: string;
      params: Record<string, string>;
    };
    list.unmount();

    // The address it goes to exists, and is given the parameter in its name.
    expect(existsSync(join(__dirname, '..', '..', 'app', `${pathname}.tsx`))).toBe(true);
    expect(Object.keys(params)).toEqual([/\[(\w+)\]$/.exec(pathname)![1]]);

    mockParams = params;
    render(<SentFlightRoute />);
    expect(await screen.findByText('Los Angeles → New York')).toBeTruthy();
  });

  it('[M5-02] until there is a loft to ask, both say it cannot be reached', async () => {
    mockParams = { id: WREN_TO_ANA.id };
    for (const Route of [InFlightRoute, SentFlightRoute]) {
      const view = render(<Route />);
      await act(async () => undefined);
      expect(screen.getByRole('alert').textContent).toBe('The loft cannot be reached.');
      view.unmount();
    }
  });
});
