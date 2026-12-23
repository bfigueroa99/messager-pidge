import { formatPastAt, type Viewport } from '@pidge/flight-sim';
import { useMemo } from 'react';
import { Text, View } from 'react-native';

import { toPlaces, type City } from '../../data/cities';
import type { InFlightDeps } from '../../data/in-flight-deps';
import type { SentFlightEnd } from '../../data/sent-flight';
import type { SentFlightDeps } from '../../data/sent-flight-deps';
import { useInFlight } from '../../data/use-in-flight';
import { useSentFlightEnd } from '../../data/use-sent-flight-end';
import { t } from '../copy/strings';
import { sharedStyles } from '../theme/styles';
import { Unreachable } from '../Unreachable';
import { FlightScreen } from './FlightScreen';

export interface SentFlightScreenProps {
  readonly deps: InFlightDeps;
  /** What became of it, once it is no longer in the air. */
  readonly ends: SentFlightDeps;
  readonly flightId: string;
  readonly cities: readonly City[];
  readonly now: () => number;
  readonly offsetMinutesAt: (epochMs: number) => number;
  /** The size to draw the chart at — see `FlightScreen`. */
  readonly viewport: Viewport;
  /** How tall the feed under the card may be (`useChartAndFeed`). */
  readonly feedHeight: number;
}

/**
 * `[M5-02]` One of the caller's own birds, found again from the list. When it
 * stops being in the air is `useInFlight`'s to say, for this and for the list.
 *
 * `[M6-03]` After that the screen says what became of it, and only once the
 * database has (INV-5): until then, that it is no longer in the air. There is no
 * note here and nothing to press (INV-2, §8).
 */
export function SentFlightScreen({
  deps,
  ends,
  flightId,
  cities,
  now,
  offsetMinutesAt,
  viewport,
  feedHeight,
}: SentFlightScreenProps) {
  const load = useInFlight(deps, cities, now);
  const places = useMemo(() => toPlaces(cities), [cities]);
  const bird = load.state === 'ready' ? load.birds.find(({ id }) => id === flightId) : undefined;
  const end = useSentFlightEnd(ends, flightId, cities, load.state === 'ready' && bird === undefined);

  if (bird !== undefined) {
    return (
      <FlightScreen
        flight={bird.flight}
        originName={bird.originName}
        destinationName={bird.destinationName}
        places={places}
        viewport={viewport}
        feed={{ offsetMinutesAt, height: feedHeight }}
        now={now}
      />
    );
  }

  return (
    <View style={sharedStyles.screen} testID="sent-flight-screen">
      {load.state === 'offline' && <Unreachable />}
      {load.state === 'ready' && end.state !== 'asking' && (
        // It can change under somebody who is waiting for it.
        <Text style={sharedStyles.line} accessibilityLiveRegion="polite">
          {end.state === 'untold' ? t({ key: 'inFlightGone' }) : told(end.value, (atMs) => formatPastAt(atMs, now(), offsetMinutesAt))}
        </Text>
      )}
    </View>
  );
}

function told(end: SentFlightEnd, clock: (atMs: number) => string): string {
  const time = clock(end.atMs);
  return end.outcome === 'delivered'
    ? t({ key: 'sentArrived', birdName: end.birdName, recipientName: end.recipientName, time })
    : t({ key: 'death', birdName: end.birdName, place: end.place, time });
}
