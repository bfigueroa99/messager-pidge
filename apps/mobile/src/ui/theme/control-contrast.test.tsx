import { fireEvent, render, screen } from '@testing-library/react';

import { createFakeInviteDeps } from '../../data/invite-deps';
import { ComposeScreen } from '../screens/ComposeScreen';
import { InviteScreen } from '../screens/InviteScreen';
import { LoftPicker } from '../screens/LoftPicker';
import { contrastRatio } from './__fixtures__/contrast';
import { COLORS } from './tokens';

/** `rgb(1, 2, 3)` or `rgba(1, 2, 3, 1.00)`, as the DOM reports a colour. */
function toHex(css: string): string {
  const channels = css.match(/[\d.]+/g)!.slice(0, 3);
  return `#${channels.map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`;
}

function borderRatios(): number[] {
  return [...screen.queryAllByRole('textbox'), ...screen.queryAllByRole('button')]
    .map((control) => getComputedStyle(control))
    .filter((style) => parseFloat(style.borderTopWidth) > 0)
    .map((style) => contrastRatio(toHex(style.borderTopColor), COLORS.paper));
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
});
