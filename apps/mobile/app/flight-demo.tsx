import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import type { PublicFlight } from '@pidge/flight-sim';

import { FlightScreen } from '../src/ui/screens/FlightScreen';
import { useChartAndFeed } from '../src/ui/screens/use-chart-viewport';
import { CITIES, toPlaces } from '../src/data/cities';
import { createClockDeps } from '../src/data/clock-deps';
import { deviceOffsetMinutesAt } from '../src/data/loft';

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
type DemoRoute = Pick<
  PublicFlight,
  'origin' | 'destination' | 'distanceKm' | 'initialBearingDeg' | 'effectiveSpeedKmh'
> & { readonly originName: string; readonly destinationName: string; readonly durationMs: number };

const NEW_YORK = { lat: 40.7128, lon: -74.006 };

// LA-NYC, matching FlightCard's own fixture.
const EAST: DemoRoute = {
  originName: 'Los Angeles',
  destinationName: 'New York',
  origin: { lat: 34.0522, lon: -118.2437 },
  destination: NEW_YORK,
  distanceKm: 3936,
  initialBearingDeg: 66,
  effectiveSpeedKmh: 178.3,
  durationMs: 79_380_000,
};

// `?route=south`: the shape that fills a chart's height rather than its width,
// which nothing else in an exported build can show until flights are real
// (M1-11). `tests/web-export.test.ts` looks at it.
const SOUTH: DemoRoute = {
  originName: 'New York',
  destinationName: 'Santiago',
  origin: NEW_YORK,
  destination: { lat: -33.4489, lon: -70.6693 },
  distanceKm: 8253,
  initialBearingDeg: 177,
  effectiveSpeedKmh: 155.6,
  durationMs: 190_950_000,
};

const PLACES = toPlaces(CITIES);

function makeDemoFlight(route: DemoRoute): PublicFlight {
  // Anchored to the moment this route mounts, 40% through the flight, so
  // opening it always shows a bird mid-journey rather than one that arrived
  // however long ago the container happened to boot.
  const departsAtMs = Date.now() - Math.round(route.durationMs * 0.4);
  return {
    origin: route.origin,
    destination: route.destination,
    departsAtMs,
    arrivesAtMs: departsAtMs + route.durationMs,
    distanceKm: route.distanceKm,
    initialBearingDeg: route.initialBearingDeg,
    effectiveSpeedKmh: route.effectiveSpeedKmh,
    simVersion: 1,
  };
}

export default function FlightDemoRoute() {
  const { viewport, feedHeight } = useChartAndFeed();
  const { route } = useLocalSearchParams<{ route?: string }>();
  const demo = route === 'south' ? SOUTH : EAST;
  const flight = useMemo(() => makeDemoFlight(demo), [demo]);
  const clock = useMemo(() => createClockDeps(Date.now()), []);

  return (
    <FlightScreen
      flight={flight}
      originName={demo.originName}
      destinationName={demo.destinationName}
      places={PLACES}
      viewport={viewport}
      feed={{ offsetMinutesAt: deviceOffsetMinutesAt, height: feedHeight }}
      now={clock.now}
    />
  );
}
