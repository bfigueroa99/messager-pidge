import { formatDistance, KM_PER_MILE } from './format';
import { haversineKm } from './geo';
import type { DispatchPlace } from './passage';
import { nearestPlace } from './place';
import { flightStateAt } from './state';
import type { PublicFlight } from './types';

/** How long the loft's word that a bird is in the air holds once this clock
 * has it landed. Whoever asks the loft again should do so twice in this time,
 * so that one missed answer changes nothing. */
export const LISTING_HOLDS_MS = 2 * 60_000;

/**
 * Which of the birds the loft listed at `listedAtMs` are still in the air at
 * `nowMs`, the next to land first (M5-02). Both are this device's clock, which
 * may be minutes off, so it never overrules the loft: a bird is in the air
 * until its arrival or for `LISTING_HOLDS_MS` after the loft last said so,
 * whichever is later. In between it is arriving. After that, with no word from
 * the loft, its time has passed and it is taken to have landed.
 *
 * Goes by arrival time alone: a bird that fell is only known to have fallen
 * once the database stops listing it (INV-5).
 */
export function inFlight<T extends { readonly arrivesAtMs: number }>(
  birds: readonly T[],
  { listedAtMs, nowMs }: { readonly listedAtMs: number; readonly nowMs: number },
): T[] {
  for (const bird of birds) {
    if (!Number.isFinite(bird.arrivesAtMs)) {
      throw new RangeError(`inFlight: arrivesAtMs must be a finite epoch ms, got ${bird.arrivesAtMs}`);
    }
  }
  return birds
    .filter((bird) => nowMs < Math.max(bird.arrivesAtMs, listedAtMs + LISTING_HOLDS_MS))
    .sort((a, b) => a.arrivesAtMs - b.arrivesAtMs);
}

/** Within this of a city's centre, "over" it is true enough to say. */
const OVER_KM = 100;
/** Further out the distance is given to the nearest ten: a bird is not a GPS. */
const ROUNDED_TO = 10;
const MINUTE = 60_000;

/**
 * Where the bird is, for §5's in-flight line: "Over Denver, Colorado", or
 * "About 140 mi from Denver, Colorado" when the nearest place the caller can
 * name is not that near — over an ocean it can be a thousand miles off, and
 * "over Honolulu" would be a plain untruth. `null` when the bird is not in the
 * air, or there is no place to name.
 *
 * Taken at the top of the current minute of the time left, so it never changes
 * between two changes of the countdown it is read beside.
 */
export function whereabouts(
  flight: PublicFlight,
  places: readonly DispatchPlace[],
  nowMs: number,
  unit: 'imperial' | 'metric',
): string | null {
  return nearestNote(flight, places, nowMs, unit)?.note ?? null;
}

/** `whereabouts`, and the place it names — for the feed, which skips one it has
 * just named (M0-45). */
export function nearestNote<T extends DispatchPlace>(
  flight: PublicFlight,
  places: readonly T[],
  nowMs: number,
  unit: 'imperial' | 'metric',
): { readonly place: T; readonly note: string } | null {
  const { phase, remainingMs } = flightStateAt(flight, nowMs);
  if (phase !== 'in_flight') return null;

  // Floor, then one more: the countdown rounds down too, so both turn over at
  // the same instant, and the bird is never placed ahead of where it is.
  const minuteBeganMs = flight.arrivesAtMs - (Math.floor(remainingMs / MINUTE) + 1) * MINUTE;
  const atMs = Math.max(flight.departsAtMs, minuteBeganMs);
  const { position } = flightStateAt(flight, atMs);
  const place = nearestPlace(places, position);
  if (place === null) return null;

  const km = haversineKm(position, place);
  if (km <= OVER_KM) return { place, note: `Over ${place.label}` };

  const kmPerUnit = unit === 'imperial' ? KM_PER_MILE : 1;
  const roundedKm = Math.round(km / kmPerUnit / ROUNDED_TO) * ROUNDED_TO * kmPerUnit;
  return { place, note: `About ${formatDistance(roundedKm, unit)} from ${place.label}` };
}
