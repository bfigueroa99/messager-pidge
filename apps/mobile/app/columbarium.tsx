import { CITIES } from '../src/data/cities';
import { realColumbariumDeps } from '../src/data/columbarium-deps';
import { ColumbariumScreen } from '../src/ui/screens/ColumbariumScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function ColumbariumRoute() {
  return <ColumbariumScreen deps={realColumbariumDeps} cities={CITIES} />;
}
