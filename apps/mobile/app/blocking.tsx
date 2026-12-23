import { realBlockingDeps } from '../src/data/blocking-deps';
import { BlockingScreen } from '../src/ui/screens/BlockingScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function BlockingRoute() {
  return <BlockingScreen deps={realBlockingDeps} />;
}
