import { render, screen, waitFor } from '@testing-library/react';

import type { LoftRow } from '../../data/loft';
import { createFakeLoftDeps } from '../../data/loft-deps';
import { LoftScreen } from './LoftScreen';

// Tuesday 22 December 2026, 09:00 UTC; the viewer is on UTC.
const NOW = Date.UTC(2026, 11, 22, 9, 0);
const now = () => NOW;
const utc = () => 0;
const iso = (ms: number) => new Date(ms).toISOString();

const row = (pigeon_id: string, name: string, due_home_at: string | null, is_alive = true): LoftRow => ({
  pigeon_id,
  name,
  is_alive,
  departs_at: null,
  arrives_at: null,
  due_home_at,
});

describe('LoftScreen', () => {
  it('[M3-04] the loft lists each bird by name, home or due back', async () => {
    const rows = [
      row('p1', 'Wren', iso(Date.UTC(2026, 11, 23, 6, 20))),
      row('p2', 'Sparrow', null),
      row('p3', 'Ash', iso(NOW - 1)),
      row('p4', 'Rook', null, false),
    ];
    const { container } = render(<LoftScreen deps={createFakeLoftDeps(rows)} now={now} offsetMinutesAt={utc} />);
    await waitFor(() => expect(screen.getByText('Wren is due home at 6:20 AM tomorrow.')).toBeTruthy());
    expect(screen.getByText('Sparrow is in the loft.')).toBeTruthy();
    expect(screen.getByText('Ash is in the loft.')).toBeTruthy();
    expect(screen.getByText('The loft')).toBeTruthy();
    // The dead are the Columbarium's; the loft does not list them.
    expect(container.textContent).not.toContain('Rook');
    expect(container.textContent).not.toMatch(/empty|%/);
  });

  it('[M3-04] an empty loft reads "The loft is empty. Sparrow is due home at …"', async () => {
    const rows = [
      row('p1', 'Wren', iso(Date.UTC(2026, 11, 24, 6, 20))),
      row('p2', 'Sparrow', iso(Date.UTC(2026, 11, 22, 18, 20))),
      row('p3', 'Ash', iso(Date.UTC(2026, 11, 23, 6, 20))),
    ];
    render(<LoftScreen deps={createFakeLoftDeps(rows)} now={now} offsetMinutesAt={utc} />);
    await waitFor(() => expect(screen.getByText('The loft is empty. Sparrow is due home at 6:20 PM.')).toBeTruthy());
    expect(screen.getByText('Wren is due home at 6:20 AM Thursday.')).toBeTruthy();
    expect(screen.getByText('Ash is due home at 6:20 AM tomorrow.')).toBeTruthy();
    // Sparrow is named once, by the empty line — not again on a line of its own.
    expect(screen.queryByText('Sparrow is due home at 6:20 PM.')).toBeNull();
  });

  it('[M0-34] a bird on its way to someone is due home when it has come all the way back, not when it arrives', async () => {
    // Out at 06:00, there at 10:00, rests until 11:00, home at 15:00.
    const out = {
      ...row('p1', 'Wren', null),
      departs_at: iso(Date.UTC(2026, 11, 22, 6, 0)),
      arrives_at: iso(Date.UTC(2026, 11, 22, 10, 0)),
    };
    render(<LoftScreen deps={createFakeLoftDeps([out])} now={now} offsetMinutesAt={utc} />);
    await waitFor(() => expect(screen.getByText('The loft is empty. Wren is due home at 3:00 PM.')).toBeTruthy());
  });

  it('[M3-04] a loft whose birds are all lost says only that it is empty', async () => {
    const rows = [row('p1', 'Wren', null, false), row('p2', 'Sparrow', null, false)];
    render(<LoftScreen deps={createFakeLoftDeps(rows)} now={now} offsetMinutesAt={utc} />);
    await waitFor(() => expect(screen.getByText('The loft is empty.')).toBeTruthy());
    expect(screen.queryByText(/due home/)).toBeNull();
  });

  it('[M3-04] a loft that cannot be reached says so in-fiction', async () => {
    render(<LoftScreen deps={createFakeLoftDeps(new Error('down'))} now={now} offsetMinutesAt={utc} />);
    await waitFor(() => expect(screen.getByText('The loft cannot be reached.')).toBeTruthy());
    expect(screen.queryByText(/is empty/)).toBeNull();
  });

  it('[M3-04] a row with a time that is not a time reads as unreachable, not as loading forever', async () => {
    render(<LoftScreen deps={createFakeLoftDeps([row('p1', 'Wren', 'not a time')])} now={now} offsetMinutesAt={utc} />);
    await waitFor(() => expect(screen.getByText('The loft cannot be reached.')).toBeTruthy());
  });

  it('[M3-04] times are the viewer\'s local times', async () => {
    const rows = [row('p1', 'Wren', iso(Date.UTC(2026, 11, 22, 16, 0)))];
    render(<LoftScreen deps={createFakeLoftDeps(rows)} now={now} offsetMinutesAt={() => 9 * 60} />);
    await waitFor(() => expect(screen.getByText('The loft is empty. Wren is due home at 1:00 AM tomorrow.')).toBeTruthy());
  });

  it('[M5-05] a loft that cannot be reached is announced', async () => {
    render(<LoftScreen deps={createFakeLoftDeps(new Error('down'))} now={now} offsetMinutesAt={utc} />);
    expect((await screen.findByRole('alert')).textContent).toBe('The loft cannot be reached.');
  });
});
