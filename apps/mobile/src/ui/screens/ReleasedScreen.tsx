import { formatClockTime, formatDueDayFirst } from '@pidge/flight-sim';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../copy/strings';
import { moveFocus } from '../move-focus';
import { COLORS, SPACING } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES } from '../theme/typography';
import { sharedStyles } from '../theme/styles';
import type { ComposeReleaseResult } from './ComposeScreen';

export interface ReleasedScreenProps {
  readonly recipientName: string;
  readonly result: ComposeReleaseResult;
  readonly offsetMinutesAt: (epochMs: number) => number;
  readonly onSeeInFlight: () => void;
}

/**
 * `[M5-02]` What a release comes to: §5's "Released 4:12 PM. Due tomorrow,
 * 2:14 PM." and the way to the birds in the air. "Tomorrow" is counted from
 * the release itself, which the same line names. There is nothing to undo here
 * (§8).
 */
export function ReleasedScreen({ recipientName, result, offsetMinutesAt, onSeeInFlight }: ReleasedScreenProps) {
  // This takes the place of the button that was pressed to get here.
  const statementRef = useRef<View>(null);
  useEffect(() => moveFocus(statementRef.current), []);

  return (
    <View style={sharedStyles.screen} testID="released-screen">
      <Text style={styles.title}>{t({ key: 'composeTitle', recipientName })}</Text>
      <View ref={statementRef} tabIndex={-1} accessible style={styles.statement}>
        <Text style={styles.statementText}>
          {t({
            key: 'sendConfirmed',
            releasedAt: formatClockTime(result.departsAtMs, offsetMinutesAt),
            dueAt: formatDueDayFirst(result.arrivesAtMs, result.departsAtMs, offsetMinutesAt),
          })}
        </Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onSeeInFlight} style={sharedStyles.button}>
        <Text style={sharedStyles.buttonLabel}>{t({ key: 'seeInFlight' })}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.title2,
    marginBottom: SPACING.md,
  },
  statement: {
    marginBottom: SPACING.lg,
  },
  statementText: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.title3,
  },
});
