import { realDeleteAccountDeps } from '../src/data/delete-account-deps';
import { DeleteAccountScreen } from '../src/ui/screens/DeleteAccountScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): it says the account may not have been deleted until then.
export default function DeleteAccountRoute() {
  return <DeleteAccountScreen deps={realDeleteAccountDeps} />;
}
