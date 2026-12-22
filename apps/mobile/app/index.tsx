import { StyleSheet, Text, View } from 'react-native';

import { APP_NAME } from '../src/config/app-name';
import { COLORS } from '../src/ui/theme/tokens';
import { FONT_SIZES } from '../src/ui/theme/typography';

export default function Index() {
  return (
    <View style={styles.screen} testID="ready">
      <Text style={styles.title}>{APP_NAME}</Text>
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
    color: COLORS.ink,
    fontSize: FONT_SIZES.title1,
    letterSpacing: 2,
  },
});
