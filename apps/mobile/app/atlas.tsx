import { realAtlasDeps } from '../src/data/atlas-deps';
import { CITIES } from '../src/data/cities';
import { deviceOffsetMinutesAt } from '../src/data/loft';
import { AtlasScreen } from '../src/ui/screens/AtlasScreen';

// Wired to the honest placeholder deps until a Supabase client exists
// (M1-11, Q-002): the screen reads "The loft cannot be reached." until then.
export default function AtlasRoute() {
  return <AtlasScreen deps={realAtlasDeps} cities={CITIES} offsetMinutesAt={deviceOffsetMinutesAt} />;
}
