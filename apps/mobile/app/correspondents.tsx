import { useRouter } from 'expo-router';

import { realCorrespondentsDeps } from '../src/data/correspondents-deps';
import { CorrespondentsScreen } from '../src/ui/screens/CorrespondentsScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function CorrespondentsRoute() {
  const router = useRouter();
  return (
    <CorrespondentsScreen
      deps={realCorrespondentsDeps}
      onChoose={(to) => router.push({ pathname: '/compose', params: { to } })}
      onSetHome={() => router.push('/loft-picker')}
      onInvite={() => router.push('/invite')}
    />
  );
}
