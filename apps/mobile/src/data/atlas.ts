import { formatDate, type AtlasRoute } from '@pidge/flight-sim';

import type { City } from './cities';
import { cityNameAt } from './in-flight';

/** One row of `public.atlas` (`supabase/migrations/0034_atlas_view.sql`): a route
 * the caller's birds have arrived by. The database has no row for a bird in the air
 * or for one that fell. */
export interface AtlasRow {
  readonly origin_lat: number;
  readonly origin_lon: number;
  readonly dest_lat: number;
  readonly dest_lon: number;
  readonly origin_label: string | null;
  readonly dest_label: string | null;
  readonly times_flown: number;
  readonly last_flown_at: string;
}

/** One route: where it runs, for the chart, and what is said of it. */
export interface AtlasEntry {
  readonly id: string;
  readonly route: AtlasRoute;
  readonly originName: string;
  readonly destinationName: string;
  readonly timesFlown: number;
  /** The day it was last flown, where the reader is. */
  readonly lastFlownOn: string;
}

/** In the order the database gives them: the last flown first. */
export function toAtlasEntries(
  rows: readonly AtlasRow[],
  cities: readonly City[],
  offsetMinutesAt: (epochMs: number) => number,
): AtlasEntry[] {
  return rows.map((row) => {
    const origin = { lat: row.origin_lat, lon: row.origin_lon };
    const destination = { lat: row.dest_lat, lon: row.dest_lon };
    return {
      id: [origin.lat, origin.lon, destination.lat, destination.lon].join(','),
      route: { origin, destination },
      originName: row.origin_label ?? cityNameAt(origin, cities),
      destinationName: row.dest_label ?? cityNameAt(destination, cities),
      timesFlown: row.times_flown,
      lastFlownOn: formatDate(Date.parse(row.last_flown_at), offsetMinutesAt),
    };
  });
}
