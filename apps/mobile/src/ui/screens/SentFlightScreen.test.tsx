import { act, render, screen } from '@testing-library/react';

import { RELEASED_AT, WREN_TO_ANA } from '../../data/__fixtures__/in-flight';
import { CITIES } from '../../data/cities';
import { createFakeInFlightDeps, type InFlightDeps } from '../../data/in-flight-deps';
import { SentFlightScreen } from './SentFlightScreen';

const HOUR = 3_600_000;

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
