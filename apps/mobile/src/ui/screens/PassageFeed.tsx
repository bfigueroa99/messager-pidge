import { memo, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { dispatches, formatPastAt, type DispatchPlace, type PublicFlight } from '@pidge/flight-sim';

import { t } from '../copy/strings';
import { COLORS, SPACING } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES, LINE_HEIGHT_RATIO } from '../theme/typography';

const TICK_MS = 1000;

export interface PassageFeedProps {
  readonly flight: PublicFlight;
  /** Places the feed may name. With none, it says nothing. */
  readonly places: readonly DispatchPlace[];
  /** The current time, in epoch ms — same contract as `FlightCard`'s. */
  readonly now: () => number;
  /** The clock of whoever is reading. */
  readonly offsetMinutesAt: (epochMs: number) => number;
  /** How tall it may be. What does not fit scrolls. */
  readonly height: number;
  readonly unit: 'imperial' | 'metric';
}

/**
 * `[M6-04]` Passage (PRODUCT.md §7) under the flight card: what the bird has
 * flown over so far, the latest first. `dispatches` writes the lines and leaves
 * out any whose moment has not come (INV-5); no flight has its weather on record,
 * so none is passed to it.
 *
 * In `memo`, with a tick of its own, for the reason `FlightCard` is: the screen
 * around it draws up to 60 times a second.
 */
export const PassageFeed = memo(function PassageFeed({
  flight,
  places,
  now,
  offsetMinutesAt,
  height,
  unit,
}: PassageFeedProps) {
  const [nowMs, setNowMs] = useState(() => now());
  const nowRef = useRef(now);
  nowRef.current = now;

  useEffect(() => {
    const id = setInterval(() => setNowMs(nowRef.current()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const lines = dispatches(flight, places, nowMs, { unit }).reverse();
  if (lines.length === 0) return null;

  return (
    // Reachable with a keyboard, which is how it is scrolled without a finger.
    <ScrollView
      style={[styles.feed, { maxHeight: height }]}
      contentContainerStyle={styles.lines}
      testID="passage"
      role="region"
      aria-label={t({ key: 'passageLabel' })}
      tabIndex={0}
    >
      <View role="list">
        {lines.map(({ atMs, text }) => (
          <View key={atMs} role="listitem">
            <Text style={styles.line}>
              {t({ key: 'passageLine', time: formatPastAt(atMs, nowMs, offsetMinutesAt), text })}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  feed: {
    // The time left above it stays whole; this and the chart give way.
    flexGrow: 0,
    flexShrink: 1,
  },
  lines: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.md,
  },
  line: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.subhead,
    lineHeight: FONT_SIZES.subhead * LINE_HEIGHT_RATIO,
    marginBottom: SPACING.xs,
  },
});
