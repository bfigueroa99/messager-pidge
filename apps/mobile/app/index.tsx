import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { APP_NAME } from '../src/config/app-name';
import { t } from '../src/ui/copy/strings';
import { ScreenTitle } from '../src/ui/ScreenTitle';
import { sharedStyles } from '../src/ui/theme/styles';
import { COLORS, SPACING } from '../src/ui/theme/tokens';
import { FONT_SIZES } from '../src/ui/theme/typography';

export default function Index() {
  const router = useRouter();
  return (
    <View style={styles.screen} testID="ready">
      <ScreenTitle style={styles.title}>{APP_NAME}</ScreenTitle>
      {/* A flight takes a day. Whoever released a bird will have closed the app
       * since, and this is where it opens (M5-02). */}
      <Pressable accessibilityRole="button" onPress={() => router.push('/in-flight')} style={sharedStyles.button}>
        <Text style={sharedStyles.buttonLabel}>{t({ key: 'seeInFlight' })}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper,
  },
  title: {
    fontSize: FONT_SIZES.title1,
    letterSpacing: 2,
    marginBottom: SPACING.lg,
  },
});
