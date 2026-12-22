import { formatEta, formatEtaSpoken, nearestPlace, type LatLng, type PublicFlight } from '@pidge/flight-sim';

import type { City } from './cities';

/**
 * One of the caller's own birds in the air (M5-02): a `flights` row they sent,
 * with the names of the bird and of whoever it is for. Everything here is
 * already theirs to read; the query is the one
 * `supabase/tests/rls/in-flight.test.ts` runs against the real policies.
 * There is no weather in it because nothing records any (see M5-02).
 */
export interface InFlightRow {
  readonly id: string;
  readonly origin_lat: number;
  readonly origin_lon: number;
  readonly dest_lat: number;
  readonly dest_lon: number;
  readonly distance_km: number;
  readonly initial_bearing_deg: number;
  readonly effective_speed_kmh: number;
  readonly sim_version: number;
  readonly departs_at: string;
  readonly arrives_at: string;
  readonly recipient_name: string | null;
  /** `null` for a flight released without naming a bird. */
  readonly bird_name: string | null;
}

export interface InFlightBird {
  readonly id: string;
  readonly birdName: string | null;
  readonly recipientName: string;
  readonly originName: string;
  readonly destinationName: string;
  readonly arrivesAtMs: number;
  readonly flight: PublicFlight;
}

/** One line of the list, already in words. */
export interface InFlightEntry {
  readonly id: string;
  readonly birdName: string | null;
  readonly recipientName: string;
  readonly timeLeft: string;
  readonly timeLeftSpoken: string;
}

function epochMs(value: string, what: string): number {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new RangeError(`in-flight row: ${what} is not a time: ${value}`);
  return ms;
}

/** Lofts are snapped to a city (INV-7), so the nearest one is the loft's own. */
function cityNameAt(at: LatLng, cities: readonly City[]): string {
  const city = nearestPlace(cities, at);
  if (city === null) throw new RangeError('in-flight row: no cities to name its ends after');
  return city.name;
}

export function toInFlightBird(row: InFlightRow, cities: readonly City[]): InFlightBird {
  const origin = { lat: row.origin_lat, lon: row.origin_lon };
  const destination = { lat: row.dest_lat, lon: row.dest_lon };
  const arrivesAtMs = epochMs(row.arrives_at, 'arrives_at');
  const destinationName = cityNameAt(destination, cities);
  return {
    id: row.id,
    birdName: row.bird_name,
    recipientName: row.recipient_name ?? destinationName,
    originName: cityNameAt(origin, cities),
    destinationName,
    arrivesAtMs,
    flight: {
      origin,
      destination,
      departsAtMs: epochMs(row.departs_at, 'departs_at'),
      arrivesAtMs,
      distanceKm: row.distance_km,
      initialBearingDeg: row.initial_bearing_deg,
      effectiveSpeedKmh: row.effective_speed_kmh,
      simVersion: row.sim_version,
    },
  };
}

/** The words for birds already known to be in the air, in the order given:
 * which ones those are is `useInFlight`'s to say. */
export function toInFlightEntries(birds: readonly InFlightBird[], nowMs: number): InFlightEntry[] {
  return birds.map(({ id, birdName, recipientName, arrivesAtMs }) => ({
    id,
    birdName,
    recipientName,
    timeLeft: formatEta(arrivesAtMs - nowMs),
    timeLeftSpoken: formatEtaSpoken(arrivesAtMs - nowMs),
  }));
}
