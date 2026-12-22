import { useRouter } from 'expo-router';
import { useMemo } from 'react';

import { CITIES } from '../src/data/cities';
import { createClockDeps } from '../src/data/clock-deps';
import { realInFlightDeps } from '../src/data/in-flight-deps';
import { InFlightScreen } from '../src/ui/screens/InFlightScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function InFlightRoute() {
  const router = useRouter();
  const clock = useMemo(() => createClockDeps(Date.now()), []);
  return (
    <InFlightScreen
      deps={realInFlightDeps}
      cities={CITIES}
      now={clock.now}
      onOpen={(flightId) => router.push({ pathname: '/flight/[id]', params: { id: flightId } })}
    />
  );
}
