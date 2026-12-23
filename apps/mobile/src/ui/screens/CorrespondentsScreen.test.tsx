import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { planFlight } from '@pidge/flight-sim';

import { ANA_AND_ELI, ANA_IN_NEW_YORK, ELI_WITH_NO_LOFT, LOS_ANGELES } from '../../data/__fixtures__/correspondents';
import { toCorrespondents, type CorrespondentsAnswer } from '../../data/correspondents';
import { createFakeCorrespondentsDeps } from '../../data/correspondents-deps';
import type { ComposeDeps } from './ComposeScreen';
import { CorrespondentsScreen } from './CorrespondentsScreen';
import { WriteToScreen } from './WriteToScreen';

const NOWHERE = { home_lat: null, home_lon: null };
const nothing = () => undefined;
const never: ComposeDeps = { release: () => new Promise(nothing) };

function list(answer: CorrespondentsAnswer | Error) {
  const chosen: string[] = [];
  const asked: string[] = [];
  render(
    <CorrespondentsScreen
      deps={createFakeCorrespondentsDeps(answer)}
      onChoose={(id) => chosen.push(id)}
      onSetHome={() => asked.push('home')}
      onInvite={() => asked.push('invite')}
    />,
  );
  return { chosen, asked };
}

function write(to: string | null, answer: CorrespondentsAnswer | Error = ANA_AND_ELI, composeDeps = never) {
  const asked: string[] = [];
  render(
    <WriteToScreen
      deps={createFakeCorrespondentsDeps(answer)}
      composeDeps={composeDeps}
      to={to}
      offsetMinutesAt={() => 0}
      onSeeInFlight={nothing}
      onReleasedSeeInFlight={() => asked.push('in the air')}
      onChooseSomeone={() => asked.push('choose')}
    />,
  );
  return asked;
}

describe('writing to a real correspondent', () => {
  it('[M4-02] the correspondents screen lists each by name and city', async () => {
    const zoe = { ...ANA_IN_NEW_YORK, user_id: 'user-zoe', display_name: 'Zoe', city_label: 'Boston, MA' };
    list({ own: LOS_ANGELES, rows: [zoe, ANA_IN_NEW_YORK] });
    await screen.findByText('Zoe, Boston, MA');
    // In the database's order, not one of its own.
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Zoe, Boston, MA', 'Ana, New York, NY']);
  });

  it('[M4-02] choosing one opens compose with their name and the real distance', async () => {
    const { chosen } = list(ANA_AND_ELI);
    fireEvent.click(await screen.findByText('Ana, New York, NY'));
    expect(chosen).toEqual(['user-ana']);

    write(chosen[0]!);
    expect(await screen.findByText('To Ana')).toBeTruthy();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Over Nebraska.' } });
    fireEvent.click(screen.getByText('Release'));
    expect(screen.getByText(/^Due in about 1 day\./)).toBeTruthy();

    // The distance is the one the engine flies.
    const plan = planFlight({
      origin: { lat: LOS_ANGELES.home_lat, lon: LOS_ANGELES.home_lon },
      destination: { lat: 40.7128, lon: -74.006 },
      departsAtMs: 0,
      seed: 1,
    });
    expect(toCorrespondents(ANA_AND_ELI).people[0]!.distanceKm).toBe(plan.pub.distanceKm);
  });

  it('[M4-02] a nearer correspondent is previewed a shorter flight', async () => {
    write('user-ana', { ...ANA_AND_ELI, own: { home_lat: 41.8781, home_lon: -87.6298 } });
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Hello.' } });
    fireEvent.click(screen.getByText('Release'));
    expect(screen.queryByText(/^Due in about 1 day\./)).toBeNull();
    expect(screen.getByText(/^Due in about 6 hours 40 minutes\./)).toBeTruthy();
  });

  it('[M4-02] a correspondent without a loft cannot be written to, and the screen says why', async () => {
    const { chosen } = list({ own: LOS_ANGELES, rows: [ELI_WITH_NO_LOFT] });
    const line = await screen.findByText('Eli has not set a home location yet, so no bird can reach them.');
    fireEvent.click(line);
    expect(chosen).toEqual([]);
    expect(screen.queryByRole('button')).toBeNull();

    // Nor through the address.
    const asked = write('user-eli');
    fireEvent.click(await screen.findByRole('button', { name: 'Write to someone' }));
    expect(asked).toEqual(['choose']);
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('[M4-02] somebody with no loft of their own is asked to set one first', async () => {
    const { chosen, asked } = list({ own: NOWHERE, rows: [ANA_IN_NEW_YORK] });
    fireEvent.click(await screen.findByText('Ana, New York, NY'));
    fireEvent.click(screen.getByText('Set your home location'));
    expect(chosen).toEqual([]);
    expect(asked).toEqual(['home']);
  });

  it('[M4-02] with nobody to write to, the way on is an invite', async () => {
    const { asked } = list({ own: LOS_ANGELES, rows: [] });
    fireEvent.click(await screen.findByText('Invite someone'));
    expect(asked).toEqual(['invite']);
  });

  it('[M4-02] an address that names nobody, or a stranger, opens no letter', async () => {
    write(null);
    write('user-nobody');
    await waitFor(() =>
      expect(screen.getAllByText('No bird can leave from here. Choose who to write to.')).toHaveLength(2),
    );
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('[M4-02] a loft that cannot be reached is said on both screens, and nobody is said to be missing', async () => {
    list(new Error('down'));
    write('user-ana', new Error('down'));
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2));
    for (const alert of screen.getAllByRole('alert')) expect(alert.textContent).toBe('The loft cannot be reached.');
    expect(screen.queryByText(/nobody/)).toBeNull();
  });

  it('[M4-02] what came of the release carries the same name', async () => {
    const release = () => Promise.resolve({ flightId: 'f', departsAtMs: 0, arrivesAtMs: 3_600_000 });
    const asked = write('user-ana', ANA_AND_ELI, { release });
    fireEvent.change(await screen.findByRole('textbox'), { target: { value: 'Over Nebraska.' } });
    fireEvent.click(screen.getByText('Release'));
    fireEvent.click(screen.getByText('Release'));
    expect(await screen.findByTestId('released-screen', undefined, { timeout: 5000 })).toBeTruthy();
    expect(screen.getByRole('heading').textContent).toBe('To Ana');
    fireEvent.click(screen.getByText('See the birds in the air'));
    expect(asked).toEqual(['in the air']);
  });
});
