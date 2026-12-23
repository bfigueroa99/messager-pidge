import { ScrollView, Text } from 'react-native';

import { t } from '../copy/strings';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';

/** `[M1-21]` What an arrival comes to: §5's line, and the letter under it. The
 * same whether it is seen as the bird lands or found again later (`[M4-03]`). */
export function ArrivalScene({ senderName, body }: { readonly senderName: string; readonly body: string }) {
  return (
    <ScrollView style={sharedStyles.screen} testID="arrival-screen">
      <ScreenTitle>{t({ key: 'arrival', senderName })}</ScreenTitle>
      <Text style={sharedStyles.line}>{body}</Text>
    </ScrollView>
  );
}
