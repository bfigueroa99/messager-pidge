import { useLocalSearchParams, useRouter } from 'expo-router';

import { realComposeDeps } from '../src/data/compose-deps';
import { realCorrespondentsDeps } from '../src/data/correspondents-deps';
import { deviceOffsetMinutesAt } from '../src/data/loft';
import { WriteToScreen } from '../src/ui/screens/WriteToScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
// `realComposeDeps` learns who the bird is for in M1-11 too, from `to`.
export default function ComposeRoute() {
  const router = useRouter();
  const { to } = useLocalSearchParams<{ to?: string | string[] }>();
  return (
    <WriteToScreen
      deps={realCorrespondentsDeps}
      composeDeps={realComposeDeps}
      to={typeof to === 'string' ? to : null}
      offsetMinutesAt={deviceOffsetMinutesAt}
      onSeeInFlight={() => router.push('/in-flight')}
      // Replaced, so that going back from the list never lands on a
      // confirmation of a release long done.
      onReleasedSeeInFlight={() => router.replace('/in-flight')}
      onChooseSomeone={() => router.replace('/correspondents')}
    />
  );
}
