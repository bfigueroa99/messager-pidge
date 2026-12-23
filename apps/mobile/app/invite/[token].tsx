import { buildInviteLink, parseInviteLink } from '@pidge/flight-sim';
import { useLocalSearchParams, useRouter } from 'expo-router';

import identity from '../../src/config/app-name.json';
import { realInviteDeps } from '../../src/data/invite-deps';
import { InviteScreen } from '../../src/ui/screens/InviteScreen';

// `loft://invite/<token>` opens here (expo-router maps the path to this
// file). The token is put back into a link and checked by the engine before
// it reaches the field; a bad one leaves the field empty. Accepting is still a
// press. Not evaluated: no device or simulator in this container.
export default function InviteLinkRoute() {
  const router = useRouter();
  const { token } = useLocalSearchParams<{ token?: string }>();
  const candidate = typeof token === 'string' ? `${identity.slug}://invite/${token}` : '';
  const parsed = parseInviteLink(identity.slug, candidate);
  return (
    <InviteScreen
      deps={realInviteDeps}
      scheme={identity.slug}
      initialLink={parsed === null ? '' : buildInviteLink(identity.slug, parsed)}
      onJoined={() => router.replace('/correspondents')}
    />
  );
}
