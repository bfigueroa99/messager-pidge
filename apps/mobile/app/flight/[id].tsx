import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';

import { CITIES } from '../../src/data/cities';
import { createClockDeps } from '../../src/data/clock-deps';
import { realInFlightDeps } from '../../src/data/in-flight-deps';
import { deviceOffsetMinutesAt } from '../../src/data/loft';
import { realSentFlightDeps } from '../../src/data/sent-flight-deps';
import { SentFlightScreen } from '../../src/ui/screens/SentFlightScreen';
import { useChartAndFeed } from '../../src/ui/screens/use-chart-viewport';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function SentFlightRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const clock = useMemo(() => createClockDeps(Date.now()), []);
  const { viewport, feedHeight } = useChartAndFeed();
  return (
    <SentFlightScreen
      deps={realInFlightDeps}
      ends={realSentFlightDeps}
      flightId={id}
      cities={CITIES}
      now={clock.now}
      offsetMinutesAt={deviceOffsetMinutesAt}
      viewport={viewport}
      feedHeight={feedHeight}
    />
  );
}
