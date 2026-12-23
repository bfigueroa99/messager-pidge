import { act, fireEvent, render, screen } from '@testing-library/react';

import { RELEASED_AT, UNNAMED_TO_ELI, WREN_TO_ANA } from '../../data/__fixtures__/in-flight';
import { CITIES } from '../../data/cities';
import { createFakeInFlightDeps } from '../../data/in-flight-deps';
import { createFakeInviteDeps } from '../../data/invite-deps';
import { ComposeScreen } from '../screens/ComposeScreen';
import { InFlightScreen } from '../screens/InFlightScreen';
import { InviteScreen } from '../screens/InviteScreen';
import { LoftPicker } from '../screens/LoftPicker';
import { ReleasedScreen } from '../screens/ReleasedScreen';

/** The smallest side Apple's guidelines and WCAG 2.5.5 ask of a target. */
const MIN_POINTS = 44;

/** The height every control on the page is guaranteed, whatever is in it. */
function guaranteedHeights(): number[] {
  return [...screen.queryAllByRole('textbox'), ...screen.queryAllByRole('button')].map(
    (control) => parseFloat(getComputedStyle(control).minHeight) || 0,
  );
}

function expectTargets(count: number): void {
  const heights = guaranteedHeights();
  expect(heights).toHaveLength(count);
  for (const height of heights) expect(height).toBeGreaterThanOrEqual(MIN_POINTS);
}

describe('the size of what can be touched', () => {
  it('[M5-09] on compose, at every step of a release', async () => {
    render(
      <ComposeScreen
        deps={{ release: () => Promise.reject(new Error('no answer')) }}
        recipientName="Ana"
        distanceKm={3936}
        onReleased={() => undefined}
        onSeeInFlight={() => undefined}
      />,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Over Nebraska.' } });
    expectTargets(2);
    fireEvent.click(screen.getByText('Release'));
    expectTargets(3);
    fireEvent.click(screen.getByText('Release'));
    await screen.findByText('See the birds in the air', undefined, { timeout: 5000 });
    expectTargets(3);
  });

  it('[M5-09] on the loft picker, for the field and for every city in the list', () => {
    render(<LoftPicker deps={{ saveLoft: () => Promise.resolve() }} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'San' } });
    expect(screen.getAllByRole('button').length).toBeGreaterThan(1);
    expectTargets(1 + screen.getAllByRole('button').length);
  });

  it('[M5-09] on invites, a released bird and the birds in the air', async () => {
    const invite = render(<InviteScreen deps={createFakeInviteDeps({})} scheme="pidge" onJoined={() => undefined} />);
    expectTargets(3);
    invite.unmount();

    const released = render(
      <ReleasedScreen
        recipientName="Ana"
        result={{ flightId: 'flight-wren', departsAtMs: RELEASED_AT, arrivesAtMs: RELEASED_AT + 1 }}
        offsetMinutesAt={() => 0}
        onSeeInFlight={() => undefined}
      />,
    );
    expectTargets(1);
    released.unmount();

    render(
      <InFlightScreen
        deps={createFakeInFlightDeps([WREN_TO_ANA, UNNAMED_TO_ELI])}
        cities={CITIES}
        now={() => RELEASED_AT}
        onOpen={() => undefined}
      />,
    );
    await act(async () => undefined);
    expectTargets(2);
  });
});
