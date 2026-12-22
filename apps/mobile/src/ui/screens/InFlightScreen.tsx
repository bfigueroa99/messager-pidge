import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import type { City } from '../../data/cities';
import { toInFlightEntries } from '../../data/in-flight';
import type { InFlightDeps } from '../../data/in-flight-deps';
import { useInFlight } from '../../data/use-in-flight';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { COLORS, SPACING, TOUCH_TARGET } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES } from '../theme/typography';
import { sharedStyles } from '../theme/styles';

const TICK_MS = 1000;

export interface InFlightScreenProps {
  readonly deps: InFlightDeps;
  readonly cities: readonly City[];
  /** The current time, in epoch ms — same contract as `FlightCard`'s. */
  readonly now: () => number;
  readonly onOpen: (flightId: string) => void;
}

/**
 * `[M5-02]` The birds this person has released and that are still in the air,
 * each with who it is for and the time it has left; opening one shows its
 * flight. Which birds, in what order and the words for the time all come from
 * `toInFlightEntries`; this only draws. No counts, percentages or progress
 * bars (§6).
 */
export function InFlightScreen({ deps, cities, now, onOpen }: InFlightScreenProps) {
  const load = useInFlight(deps, cities);
  const [nowMs, setNowMs] = useState(() => now());

  // Read through a ref, as `FlightCard` does, so an inline `now` never
  // restarts the interval before it has ticked.
  const nowRef = useRef(now);
  nowRef.current = now;
  useEffect(() => {
    const id = setInterval(() => setNowMs(nowRef.current()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const entries = load.state === 'ready' ? toInFlightEntries(load.birds, nowMs) : [];

  return (
    <ScrollView style={sharedStyles.screen} testID="in-flight-screen">
      <Text style={styles.title}>{t({ key: 'inFlightTitle' })}</Text>
      {load.state === 'offline' && (
        <Text {...ALERT} style={styles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && entries.length === 0 && <Text style={styles.line}>{t({ key: 'inFlightEmpty' })}</Text>}
      {entries.map(({ id, birdName, recipientName, timeLeft, timeLeftSpoken }) => (
        <Pressable
          key={id}
          accessibilityRole="button"
          accessibilityLabel={t({ key: 'inFlightBirdLabel', birdName, recipientName, timeLeft: timeLeftSpoken })}
          onPress={() => onOpen(id)}
          style={styles.row}
        >
          <Text style={styles.line}>{t({ key: 'inFlightBird', birdName, recipientName })}</Text>
          <Text style={styles.timeLeft}>{timeLeft}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.title2,
    marginBottom: SPACING.md,
  },
  line: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
  },
  row: {
    minHeight: TOUCH_TARGET,
    paddingVertical: SPACING.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.chartCoastline,
  },
  timeLeft: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.numeric,
    fontSize: FONT_SIZES.title3,
    marginTop: SPACING.xs,
  },
});
