import { useRouter } from 'expo-router';

import { realLettersDeps } from '../../src/data/letters-deps';
import { deviceOffsetMinutesAt } from '../../src/data/loft';
import { LettersScreen } from '../../src/ui/screens/LettersScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function LettersRoute() {
  const router = useRouter();
  return (
    <LettersScreen
      deps={realLettersDeps}
      offsetMinutesAt={deviceOffsetMinutesAt}
      onOpen={(id) => router.push({ pathname: '/letters/[id]', params: { id } })}
    />
  );
}
