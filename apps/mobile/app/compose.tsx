import { useRouter } from 'expo-router';
import { useState } from 'react';

import { realComposeDeps } from '../src/data/compose-deps';
import { deviceOffsetMinutesAt } from '../src/data/loft';
import { ComposeScreen, type ComposeReleaseResult } from '../src/ui/screens/ComposeScreen';
import { ReleasedScreen } from '../src/ui/screens/ReleasedScreen';

// Placeholder recipient/distance, named honestly as a placeholder — there is
// no conversation list or contacts screen anywhere in the app yet to have
// navigated here from, so there is no real recipient to resolve (matching
// the precedent `app/flight-demo.tsx` already set for a screen with no real
// data source to wire to yet). 3936 km is the same LA-NYC distance that
// route's own fixture uses.
const PLACEHOLDER_RECIPIENT_NAME = 'Ana';
const PLACEHOLDER_DISTANCE_KM = 3936;

export default function ComposeRoute() {
  const router = useRouter();
  const [released, setReleased] = useState<ComposeReleaseResult | null>(null);

  if (released !== null) {
    return (
      <ReleasedScreen
        recipientName={PLACEHOLDER_RECIPIENT_NAME}
        result={released}
        offsetMinutesAt={deviceOffsetMinutesAt}
        // Replaced, so that going back from the list never lands on a
        // confirmation of a release long done.
        onSeeInFlight={() => router.replace('/in-flight')}
      />
    );
  }

  return (
    <ComposeScreen
      deps={realComposeDeps}
      recipientName={PLACEHOLDER_RECIPIENT_NAME}
      distanceKm={PLACEHOLDER_DISTANCE_KM}
      onReleased={setReleased}
      onSeeInFlight={() => router.push('/in-flight')}
    />
  );
}
