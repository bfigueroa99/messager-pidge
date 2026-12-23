import { haversineKm, type LatLng } from '@pidge/flight-sim';

/**
 * One row of `public.correspondents` (`supabase/migrations/0023_correspondents.sql`):
 * somebody the caller shares a conversation with. The city and the loft are null
 * for somebody who has not set one.
 */
export interface CorrespondentRow {
  readonly conversation_id: string;
  readonly user_id: string;
  readonly display_name: string;
  readonly city_label: string | null;
  readonly home_lat: number | null;
  readonly home_lon: number | null;
}

/** The two halves of a loft on the caller's own `profiles` row. */
export interface OwnLoftRow {
  readonly home_lat: number | null;
  readonly home_lon: number | null;
}

export interface CorrespondentsAnswer {
  readonly own: OwnLoftRow;
  readonly rows: readonly CorrespondentRow[];
}

export interface Correspondent {
  readonly id: string;
  readonly name: string;
  readonly city: string | null;
  readonly hasLoft: boolean;
  /** Loft to loft, as the engine will fly it. `null` while either has none,
   * and then nobody can be written to. */
  readonly distanceKm: number | null;
}

export interface Correspondents {
  /** Whether the caller has a loft for a bird to leave from. */
  readonly hasHome: boolean;
  readonly people: readonly Correspondent[];
}

function loftOf({ home_lat, home_lon }: OwnLoftRow): LatLng | null {
  return home_lat === null || home_lon === null ? null : { lat: home_lat, lon: home_lon };
}

/** Everybody, in the order the database gives them. */
export function toCorrespondents({ own, rows }: CorrespondentsAnswer): Correspondents {
  const home = loftOf(own);
  return {
    hasHome: home !== null,
    people: rows.map((row) => {
      const loft = loftOf(row);
      return {
        id: row.user_id,
        name: row.display_name,
        city: row.city_label,
        hasLoft: loft !== null,
        distanceKm: home === null || loft === null ? null : haversineKm(home, loft),
      };
    }),
  };
}
