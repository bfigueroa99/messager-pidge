import type { Viewport } from '@pidge/flight-sim';
import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { toPlaces, type City } from '../../data/cities';
import type { InFlightDeps } from '../../data/in-flight-deps';
import { useInFlight } from '../../data/use-in-flight';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { COLORS } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES } from '../theme/typography';
import { sharedStyles } from '../theme/styles';
import { FlightScreen } from './FlightScreen';

export interface SentFlightScreenProps {
  readonly deps: InFlightDeps;
  readonly flightId: string;
  readonly cities: readonly City[];
  readonly now: () => number;
  /** The size to draw the chart at — see `FlightScreen`. */
  readonly viewport: Viewport;
}

/**
 * `[M5-02]` One of the caller's own birds, found again from the list. A bird
 * that is no longer in the air says only that: whether it arrived or fell is
 * told by the scenes made for it (M1-21, M1-22), not guessed at here. When it
 * stops being in the air is `useInFlight`'s to say, for this and for the list.
 */
export function SentFlightScreen({ deps, flightId, cities, now, viewport }: SentFlightScreenProps) {
  const load = useInFlight(deps, cities, now);
  const places = useMemo(() => toPlaces(cities), [cities]);
  const bird = load.state === 'ready' ? load.birds.find(({ id }) => id === flightId) : undefined;

  if (bird !== undefined) {
    return (
      <FlightScreen
        flight={bird.flight}
        originName={bird.originName}
        destinationName={bird.destinationName}
        places={places}
        viewport={viewport}
        now={now}
      />
    );
  }

  return (
    <View style={sharedStyles.screen} testID="sent-flight-screen">
      {load.state === 'offline' && (
        <Text {...ALERT} style={styles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && <Text style={styles.line}>{t({ key: 'inFlightGone' })}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
  },
});
