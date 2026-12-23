import { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { toLetters } from '../../data/letters';
import type { LettersDeps } from '../../data/letters-deps';
import { useLoad } from '../../data/use-load';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';
import { COLORS } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES } from '../theme/typography';

export interface LettersScreenProps {
  readonly deps: LettersDeps;
  readonly offsetMinutesAt: (epochMs: number) => number;
  readonly onOpen: (flightId: string) => void;
}

/**
 * `[M4-03]` The letters that have arrived, the newest first. Every line looks
 * the same: no count, no badge, nothing that says which were read (§8). A bird
 * that was lost is not here, and nothing here says that something is not (§6).
 */
export function LettersScreen({ deps, offsetMinutesAt, onOpen }: LettersScreenProps) {
  const load = useLoad(
    useCallback(() => deps.list().then((rows) => toLetters(rows, offsetMinutesAt)), [deps, offsetMinutesAt]),
  );

  return (
    <ScrollView style={sharedStyles.screen} testID="letters-screen">
      <ScreenTitle>{t({ key: 'lettersTitle' })}</ScreenTitle>
      {load.state === 'offline' && (
        <Text {...ALERT} style={sharedStyles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && load.value.length === 0 && (
        <Text style={sharedStyles.line}>{t({ key: 'lettersEmpty' })}</Text>
      )}
      {load.state === 'ready' &&
        load.value.map(({ id, senderName, arrivedOn }) => (
          <Pressable key={id} accessibilityRole="button" onPress={() => onOpen(id)} style={sharedStyles.button}>
            <Text style={sharedStyles.buttonLabel}>{t({ key: 'arrival', senderName })}</Text>
            <Text style={styles.day}>{arrivedOn}</Text>
          </Pressable>
        ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  day: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.footnote,
  },
});
