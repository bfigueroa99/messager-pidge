import { useRouter } from 'expo-router';

import { realOpenLoftDeps } from '../src/data/open-loft-deps';
import { OpenLoftScreen } from '../src/ui/screens/OpenLoftScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): it reads "The loft cannot be reached." until then.
export default function OpenLoftRoute() {
  const router = useRouter();
  return <OpenLoftScreen deps={realOpenLoftDeps} onOpened={() => router.replace('/loft-picker')} />;
}
