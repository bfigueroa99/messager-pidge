import { haversineKm, interpolate } from './geo';
import { clamp } from './speed';
import type { LatLng } from './types';

/** The route and timetable of one flight, as the database stores them. */
export interface TimedRoute {
  readonly origin: LatLng;
  readonly destination: LatLng;
  readonly departsAtMs: number;
  readonly arrivesAtMs: number;
}

/**
 * Where a bird that died at `diedAtMs` fell (M2-04, the Columbarium). The
 * fraction of the way is the fraction of the flight's time that had passed —
 * the same clock `planFlight` used to time the death — clamped onto the route,
 * so a stored time a millisecond off never puts a bird off its own course.
 * INV-3: this is the one place a death is placed on a map.
 */
export function deathPointAt(route: TimedRoute, diedAtMs: number): LatLng {
  if (![route.departsAtMs, route.arrivesAtMs, diedAtMs].every(Number.isFinite)) {
    throw new RangeError('deathPointAt: every time must be a finite epoch ms');
  }
  const span = route.arrivesAtMs - route.departsAtMs;
  if (span <= 0) return route.origin;
  const fraction = clamp((diedAtMs - route.departsAtMs) / span, 0, 1);
  if (fraction === 0) return route.origin;
  return interpolate(route.origin, route.destination, fraction);
}

/**
 * The place in `places` nearest to `at` by great-circle distance — correct
 * across the antimeridian, where a naive longitude difference is not. `null`
 * for an empty list. Places are a parameter: the engine carries no map data.
 */
export function nearestPlace<T extends LatLng>(places: readonly T[], at: LatLng): T | null {
  let best: T | null = null;
  let bestKm = Number.POSITIVE_INFINITY;
  for (const place of places) {
    const km = haversineKm(place, at);
    if (km < bestKm) {
      best = place;
      bestKm = km;
    }
  }
  return best;
}
