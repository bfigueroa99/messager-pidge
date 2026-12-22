import { useLocalSearchParams, useRouter } from 'expo-router';

import identity from '../../src/config/app-name.json';
import { realInviteDeps } from '../../src/data/invite-deps';
import { InviteScreen } from '../../src/ui/screens/InviteScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): both buttons read "The loft cannot be reached." until then.
// There is no conversation list yet, so a joined invite goes to the compose
// screen, which still carries its placeholder recipient (app/compose.tsx).
export default function InviteRoute() {
  const router = useRouter();
  const { link } = useLocalSearchParams<{ link?: string }>();
  return (
    <InviteScreen
      deps={realInviteDeps}
      scheme={identity.slug}
      initialLink={typeof link === 'string' ? link : ''}
      onJoined={() => router.replace('/compose')}
    />
  );
}
