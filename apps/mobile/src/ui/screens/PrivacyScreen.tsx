import { ScrollView, Text } from 'react-native';

import { KEPT } from '../copy/privacy';
import { t } from '../copy/strings';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';

/**
 * `[M6-08]` What the app keeps about you, in plain English (PRODUCT.md §5's exception,
 * §9.3). It asks the loft for nothing, so it can be read with no connection and before
 * opening one.
 */
export function PrivacyScreen() {
  return (
    <ScrollView style={sharedStyles.screen} testID="privacy-screen">
      <ScreenTitle>{t({ key: 'privacyTitle' })}</ScreenTitle>
      {KEPT.map(({ copy }) => (
        <Text key={copy.key} style={sharedStyles.line}>
          {t(copy)}
        </Text>
      ))}
    </ScrollView>
  );
}
