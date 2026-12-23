import { useMemo } from 'react';

import { createClockDeps } from '../src/data/clock-deps';
import { deviceOffsetMinutesAt } from '../src/data/loft';
import { realLoftDeps } from '../src/data/loft-deps';
import { LoftScreen } from '../src/ui/screens/LoftScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function LoftRoute() {
  const clock = useMemo(() => createClockDeps(Date.now()), []);
  return <LoftScreen deps={realLoftDeps} now={clock.now} offsetMinutesAt={deviceOffsetMinutesAt} />;
}
