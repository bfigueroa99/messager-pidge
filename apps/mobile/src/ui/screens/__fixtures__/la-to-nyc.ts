import type { PublicFlight, Viewport } from '@pidge/flight-sim';

export const T0 = 1_700_000_000_000;

/** Written out, not planned: 22h3m from Los Angeles to New York, whose distance
 * reads "2,446 mi" and whose last 60% reads "13h 13m away". The public half of a
 * flight, which is all a screen is ever given. */
export const FLIGHT: PublicFlight = {
  origin: { lat: 34.0522, lon: -118.2437 },
  destination: { lat: 40.7128, lon: -74.006 },
  departsAtMs: T0,
  arrivesAtMs: T0 + 79_380_000,
  distanceKm: 3936,
  initialBearingDeg: 66,
  effectiveSpeedKmh: 178.3,
  simVersion: 1,
};

export const VIEWPORT: Viewport = { width: 393, height: 400 };
