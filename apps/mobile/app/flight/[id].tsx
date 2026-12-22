import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { CITIES } from '../../src/data/cities';
import { createClockDeps } from '../../src/data/clock-deps';
import { realInFlightDeps } from '../../src/data/in-flight-deps';
import { SentFlightScreen } from '../../src/ui/screens/SentFlightScreen';
import { useChartViewport } from '../../src/ui/screens/use-chart-viewport';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function SentFlightRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clock = useMemo(() => createClockDeps(Date.now()), []);
  const viewport = useChartViewport();
  return (
    <SentFlightScreen deps={realInFlightDeps} flightId={id} cities={CITIES} now={clock.now} viewport={viewport} />
  );
}
