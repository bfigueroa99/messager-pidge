import type { InFlightRow } from '../in-flight';

/** Tuesday 22 December 2026, 16:12 UTC. */
export const RELEASED_AT = Date.UTC(2026, 11, 22, 16, 12);
const HOUR = 3_600_000;

/** Los Angeles to New York, 22 hours, released at `RELEASED_AT`. */
export const WREN_TO_ANA: InFlightRow = {
  id: 'flight-wren',
  origin_lat: 34.0522,
  origin_lon: -118.2437,
  dest_lat: 40.7128,
  dest_lon: -74.006,
  distance_km: 3936,
  initial_bearing_deg: 66,
  effective_speed_kmh: 178.3,
  sim_version: 1,
  departs_at: new Date(RELEASED_AT).toISOString(),
  arrives_at: new Date(RELEASED_AT + 22 * HOUR).toISOString(),
  recipient_name: 'Ana',
  bird_name: 'Wren',
};

/** Released at the same moment to somewhere nearer, by a bird with no name on record. */
export const UNNAMED_TO_ELI: InFlightRow = {
  ...WREN_TO_ANA,
  id: 'flight-eli',
  dest_lat: 41.8781,
  dest_lon: -87.6298,
  arrives_at: new Date(RELEASED_AT + 16 * HOUR).toISOString(),
  recipient_name: 'Eli',
  bird_name: null,
};
