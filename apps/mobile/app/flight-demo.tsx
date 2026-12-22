import { useMemo } from 'react';
import type { PublicFlight } from '@pidge/flight-sim';

import { FlightScreen } from '../src/ui/screens/FlightScreen';
import { useChartViewport } from '../src/ui/screens/use-chart-viewport';
import { CITIES, toPlaces } from '../src/data/cities';
import { createClockDeps } from '../src/data/clock-deps';

// Placeholder demo data, named honestly as a demo — there is no real
// send/receive flow yet (M1-07 composes and releases a bird, M1-08 reveals
// its arrival, both still `todo`) and no server-time-sync mechanism either,
// so this route cannot yet be handed a real flight id or a real
// server-corrected clock. `createClockDeps(Date.now())` here is this
// route's own concrete choice as the caller, not a violation of
// `FlightScreen`'s own "never call Date.now() internally" rule — the same
// honest-placeholder precedent `loft-picker.tsx`'s `realLoftPickerDeps`
// already set for a screen with no real backend to wire to yet. It behaves
// exactly like `Date.now()` unless `EXPO_PUBLIC_E2E` is set (M1-09). The
// clock is created fresh at mount, not shared as a module-level singleton —
// `createClockDeps`'s own docs explain why: a clock anchored at app boot
// keeps compounding a non-1 scale for as long as the process lives, so a
// screen opened long after launch would read as already finished.
const DURATION_MS = 79_380_000; // LA-NYC, matching FlightCard's own fixture

const PLACES = toPlaces(CITIES);

function makeDemoFlight(): PublicFlight {
  // Anchored to the moment this route mounts, 40% through the flight, so
  // opening it always shows a bird mid-journey rather than one that arrived
  // however long ago the container happened to boot.
  const departsAtMs = Date.now() - Math.round(DURATION_MS * 0.4);
  return {
    origin: { lat: 34.0522, lon: -118.2437 },
    destination: { lat: 40.7128, lon: -74.006 },
    departsAtMs,
    arrivesAtMs: departsAtMs + DURATION_MS,
    distanceKm: 3936,
    initialBearingDeg: 66,
    effectiveSpeedKmh: 178.3,
    simVersion: 1,
  };
}

export default function FlightDemoRoute() {
  const viewport = useChartViewport();
  const flight = useMemo(makeDemoFlight, []);
  const clock = useMemo(() => createClockDeps(Date.now()), []);

  return (
    <FlightScreen
      flight={flight}
      originName="Los Angeles"
      destinationName="New York"
      places={PLACES}
      viewport={viewport}
      now={clock.now}
    />
  );
}
