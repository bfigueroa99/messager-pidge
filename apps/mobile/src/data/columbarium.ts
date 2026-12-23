import { deathPointAt, formatDistance, nearestPlace } from '@pidge/flight-sim';

import { cityLabel, type City } from './cities';

/**
 * One row of `public.columbarium` (`supabase/migrations/0012_columbarium.sql`,
 * M2-03): one of the caller's own dead birds and the flight it fell on. The
 * route columns are `null` for a bird with no fatal flight on record. There
 * is no column for the note, and so no field for it here (§7: the note is
 * never shown, not even to the sender).
 */
export interface ColumbariumRow {
  readonly pigeon_id: string;
  readonly name: string;
  readonly acquired_at: string;
  readonly died_at: string;
  readonly distance_flown_km: number;
  readonly death_flight_id: string | null;
  readonly origin_lat: number | null;
  readonly origin_lon: number | null;
  readonly dest_lat: number | null;
  readonly dest_lon: number | null;
  readonly origin_label: string | null;
  readonly dest_label: string | null;
  readonly departs_at: string | null;
  readonly arrives_at: string | null;
}

/** What the Columbarium screen prints for one bird, already in words. */
export interface ColumbariumEntry {
  readonly id: string;
  readonly birdName: string;
  /** "2024–2026", or "2026" for a bird acquired and lost the same year (UTC). */
  readonly years: string;
  /** Lifetime distance, `formatDistance`'s own phrasing. */
  readonly distance: string;
  /** "Altoona, Pennsylvania" — `null` when there is no fatal flight to place. */
  readonly place: string | null;
}

/**
 * `[M2-04]` A row of the Columbarium, in words. The place of death is derived
 * here with the engine (`deathPointAt`, INV-3) and named after the nearest
 * bundled city — never sent by the server, which only stores the route and
 * the time.
 */
export function toColumbariumEntry(
  row: ColumbariumRow,
  cities: readonly City[],
  unit: 'imperial' | 'metric',
): ColumbariumEntry {
  const from = new Date(row.acquired_at).getUTCFullYear();
  const to = new Date(row.died_at).getUTCFullYear();
  return {
    id: row.pigeon_id,
    birdName: row.name,
    years: yearsOf(from, to),
    distance: formatDistance(row.distance_flown_km, unit),
    place: placeOfDeath(row, cities),
  };
}

/** A year that cannot be read is left out, never printed as "NaN". */
function yearsOf(from: number, to: number): string {
  if (!Number.isFinite(to)) return Number.isFinite(from) ? `${from}–` : '';
  if (!Number.isFinite(from) || from === to) return `${to}`;
  return `${from}–${to}`;
}

type FatalRoute = Pick<
  ColumbariumRow,
  'origin_lat' | 'origin_lon' | 'dest_lat' | 'dest_lon' | 'departs_at' | 'arrives_at' | 'died_at'
>;

/** `null` for a bird with no fatal flight on record, or a time that cannot be read. */
export function placeOfDeath(row: FatalRoute, cities: readonly City[]): string | null {
  if (
    row.origin_lat === null || row.origin_lon === null ||
    row.dest_lat === null || row.dest_lon === null ||
    row.departs_at === null || row.arrives_at === null
  ) {
    return null;
  }
  const departsAtMs = Date.parse(row.departs_at);
  const arrivesAtMs = Date.parse(row.arrives_at);
  const diedAtMs = Date.parse(row.died_at);
  // A timestamp this runtime cannot parse leaves the bird unplaced rather
  // than placed at NaN — which would read as "no fatal flight on record".
  if (![departsAtMs, arrivesAtMs, diedAtMs].every(Number.isFinite)) return null;
  const point = deathPointAt(
    {
      origin: { lat: row.origin_lat, lon: row.origin_lon },
      destination: { lat: row.dest_lat, lon: row.dest_lon },
      departsAtMs,
      arrivesAtMs,
    },
    diedAtMs,
  );
  const city = nearestPlace(cities, point);
  return city === null ? null : cityLabel(city);
}
