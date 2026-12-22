import type { City } from '../cities';
import type { ColumbariumRow } from '../columbarium';

/** Shared by the Columbarium's data and screen tests (M2-04). */
export const ALTOONA: City = {
  id: 'altoona',
  name: 'Altoona',
  admin1: 'Pennsylvania',
  countryCode: 'US',
  lat: 40.5187,
  lon: -78.3947,
  population: 43_000,
};

/** Wren: 2024–2026, 9,114 mi; died the moment it left Altoona, so it fell at Altoona. */
export const WREN: ColumbariumRow = {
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
