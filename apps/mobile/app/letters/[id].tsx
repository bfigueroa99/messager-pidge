import { useLocalSearchParams } from 'expo-router';

import { realLettersDeps } from '../../src/data/letters-deps';
import { deviceOffsetMinutesAt } from '../../src/data/loft';
import { LetterScreen } from '../../src/ui/screens/LetterScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function LetterRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LetterScreen deps={realLettersDeps} flightId={id} offsetMinutesAt={deviceOffsetMinutesAt} />;
}
