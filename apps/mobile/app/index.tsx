import { useRouter, type Href } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { APP_NAME } from '../src/config/app-name';
import { t, type Copy } from '../src/ui/copy/strings';
import { ScreenTitle } from '../src/ui/ScreenTitle';
import { sharedStyles } from '../src/ui/theme/styles';
import { COLORS, SPACING } from '../src/ui/theme/tokens';
import { FONT_SIZES } from '../src/ui/theme/typography';

interface Way {
  readonly to: Href;
  readonly label: Copy;
}

/** The way to every page that needs no address of its own (M6-01), each by the name
 * it goes by when it opens. A flight takes a day: whoever released a bird will have
 * closed the app since, so the birds in the air come first (M5-02). */
const LOFT: readonly Way[] = [
  { to: '/in-flight', label: { key: 'seeInFlight' } },
  { to: '/correspondents', label: { key: 'correspondentsTitle' } },
  { to: '/letters', label: { key: 'lettersTitle' } },
  { to: '/loft', label: { key: 'loftTitle' } },
  { to: '/atlas', label: { key: 'atlasTitle' } },
  { to: '/columbarium', label: { key: 'columbariumTitle' } },
  { to: '/invite', label: { key: 'inviteTitle' } },
  { to: '/open-loft', label: { key: 'openLoftTitle' } },
];

/** Plain English, and apart from the rest (PRODUCT.md §5's exception). */
const ACCOUNT: readonly Way[] = [
  { to: '/loft-picker', label: { key: 'loftPickerTitle' } },
  { to: '/blocking', label: { key: 'blockingTitle' } },
  { to: '/privacy', label: { key: 'privacyTitle' } },
  { to: '/delete-account', label: { key: 'deleteAccountTitle' } },
];

export default function Index() {
  const router = useRouter();
  const button = ({ to, label }: Way) => (
    <Pressable key={label.key} accessibilityRole="button" onPress={() => router.push(to)} style={sharedStyles.button}>
      <Text style={sharedStyles.buttonLabel}>{t(label)}</Text>
    </Pressable>
  );
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} testID="ready">
      <ScreenTitle style={styles.title}>{APP_NAME}</ScreenTitle>
      {LOFT.map(button)}
      <Text style={[sharedStyles.line, styles.apart]}>{t({ key: 'homeAccount' })}</Text>
      {ACCOUNT.map(button)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.paper,
  },
  /** In the middle while it fits, and scrolled when the text is large. */
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: SPACING.md,
  },
  title: {
    alignSelf: 'center',
    fontSize: FONT_SIZES.title1,
    letterSpacing: 2,
    marginBottom: SPACING.lg,
  },
  apart: {
    marginTop: SPACING.lg,
  },
});
