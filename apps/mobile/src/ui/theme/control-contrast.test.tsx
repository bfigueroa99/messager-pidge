import { act, fireEvent, render, screen } from '@testing-library/react';

import { RELEASED_AT, UNNAMED_TO_ELI, WREN_TO_ANA } from '../../data/__fixtures__/in-flight';
import { CITIES } from '../../data/cities';
import { createFakeInFlightDeps } from '../../data/in-flight-deps';
import { createFakeInviteDeps } from '../../data/invite-deps';
import { ComposeScreen } from '../screens/ComposeScreen';
import { InFlightScreen } from '../screens/InFlightScreen';
import { InviteScreen } from '../screens/InviteScreen';
import { LoftPicker } from '../screens/LoftPicker';
import { contrastRatio, toHex } from './__fixtures__/contrast';
import { COLORS } from './tokens';

/** One ratio per control with an edge, that of its faintest side: a row of a
 * list has only the line under it. */
function borderRatios(): number[] {
  return [...screen.queryAllByRole('textbox'), ...screen.queryAllByRole('button')]
    .map((control) => getComputedStyle(control))
    .map((style) =>
      (['top', 'right', 'bottom', 'left'] as const)
        .filter((side) => parseFloat(style.getPropertyValue(`border-${side}-width`)) > 0)
        .map((side) => contrastRatio(toHex(style.getPropertyValue(`border-${side}-color`)), COLORS.paper)),
    )
    .filter((sides) => sides.length > 0)
    .map((sides) => Math.min(...sides));
}

describe('the controls on each screen', () => {
  it('[M5-03] every bordered control on compose, the loft picker and invites is drawn in a visible edge', () => {
    const compose = render(
      <ComposeScreen
        deps={{ release: () => new Promise(() => undefined) }}
        recipientName="Ana"
        distanceKm={3936}
        onReleased={() => undefined}
      />,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Over Nebraska.' } });
    // The note and its button; then the note and the confirmation's two.
    const composing = borderRatios();
    expect(composing).toHaveLength(2);
    fireEvent.click(screen.getByText('Release'));
    const confirming = borderRatios();
    expect(confirming).toHaveLength(3);
    compose.unmount();

    const picker = render(<LoftPicker deps={{ saveLoft: () => Promise.resolve() }} />);
    const picking = borderRatios();
    expect(picking).toHaveLength(1);
    picker.unmount();

    render(
      <InviteScreen deps={createFakeInviteDeps({})} scheme="pidge" onJoined={() => undefined} />,
    );
    const inviting = borderRatios();
    expect(inviting.length).toBeGreaterThanOrEqual(1);

    for (const ratio of [...composing, ...confirming, ...picking, ...inviting]) {
      expect(ratio).toBeGreaterThanOrEqual(3);
    }
  });

  it('[M5-03] every bird in the air is a button, and the line that ends its row can be seen', async () => {
    render(
      <InFlightScreen
        deps={createFakeInFlightDeps([WREN_TO_ANA, UNNAMED_TO_ELI])}
        cities={CITIES}
        now={() => RELEASED_AT}
        onOpen={() => undefined}
      />,
    );
    await act(async () => undefined);
    const rows = borderRatios();
    expect(rows).toHaveLength(2);
    for (const ratio of rows) expect(ratio).toBeGreaterThanOrEqual(3);
  });
});
