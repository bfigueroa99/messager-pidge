import { render, screen, waitFor } from '@testing-library/react';

import type { City } from '../../data/cities';
import type { ColumbariumRow } from '../../data/columbarium';
import { createFakeColumbariumDeps } from '../../data/columbarium-deps';
import { ColumbariumScreen } from './ColumbariumScreen';

const ALTOONA: City = { id: 'altoona', name: 'Altoona', admin1: 'Pennsylvania', countryCode: 'US', lat: 40.5187, lon: -78.3947, population: 43_000 };

const WREN: ColumbariumRow = {
  pigeon_id: 'p1',
  name: 'Wren',
  acquired_at: '2024-03-02T10:00:00Z',
  died_at: '2026-06-01T12:00:00Z',
  distance_flown_km: 14_667.4,
  death_flight_id: 'f1',
  origin_lat: 40.5187,
  origin_lon: -78.3947,
  dest_lat: 40.7128,
  dest_lon: -74.006,
  origin_label: null,
  dest_label: null,
  departs_at: '2026-06-01T12:00:00Z',
  arrives_at: '2026-06-02T10:00:00Z',
};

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
});
