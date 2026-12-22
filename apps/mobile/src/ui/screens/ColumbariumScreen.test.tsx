import { render, screen, waitFor } from '@testing-library/react';

import type { ColumbariumRow } from '../../data/columbarium';
import { createFakeColumbariumDeps } from '../../data/columbarium-deps';
import { ColumbariumScreen } from './ColumbariumScreen';
import { ALTOONA, WREN } from '../../data/__fixtures__/columbarium';

describe('ColumbariumScreen', () => {
  it('[M2-04] each lost bird reads as name, years, lifetime distance and where it fell', async () => {
    const sparrow = { ...WREN, pigeon_id: 'p2', name: 'Sparrow', death_flight_id: null, origin_lat: null };
    render(<ColumbariumScreen deps={createFakeColumbariumDeps([WREN, sparrow])} cities={[ALTOONA]} />);
    await waitFor(() => expect(screen.getByText('Wren. 2024–2026. 9,114 mi. Fell near Altoona, Pennsylvania.')).toBeTruthy());
    expect(screen.getByText('Sparrow. 2024–2026. 9,114 mi.')).toBeTruthy();
    expect(screen.getByText('The Columbarium')).toBeTruthy();
  });

  it('[M2-04] an empty Columbarium says so plainly, in the canon voice', async () => {
    render(<ColumbariumScreen deps={createFakeColumbariumDeps([])} cities={[ALTOONA]} />);
    await waitFor(() => expect(screen.getByText('No bird has been lost.')).toBeTruthy());
  });

  it('[M2-04] an unreachable loft reads as offline, never as an empty Columbarium', async () => {
    render(<ColumbariumScreen deps={createFakeColumbariumDeps(new Error('down'))} cities={[ALTOONA]} />);
    await waitFor(() => expect(screen.getByText('The loft cannot be reached.')).toBeTruthy());
    expect(screen.queryByText('No bird has been lost.')).toBeNull();
  });

  it('[M2-04] the screen never renders a message body', async () => {
    // A row that somehow carried a note (a future column, a bad cast) must
    // still not show it: the screen prints only what the entry spells out.
    const leaky = { ...WREN, body: 'the coffee here is bad and I think about you constantly' } as ColumbariumRow;
    const { container } = render(<ColumbariumScreen deps={createFakeColumbariumDeps([leaky])} cities={[ALTOONA]} />);
    await waitFor(() => expect(screen.getByText(/^Wren\./)).toBeTruthy());
    expect(container.textContent).not.toContain('coffee');
  });

  it('[M5-05] an unreachable loft is announced', async () => {
    render(<ColumbariumScreen deps={createFakeColumbariumDeps(new Error('down'))} cities={[ALTOONA]} />);
    expect((await screen.findByRole('alert')).textContent).toBe('The loft cannot be reached.');
  });
});
