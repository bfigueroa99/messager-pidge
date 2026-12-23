import { memo, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  flightStateAt,
  formatDistance,
  formatDistanceSpoken,
  formatEta,
  formatEtaSpoken,
  whereabouts,
  type DispatchPlace,
  type PublicFlight,
} from '@pidge/flight-sim';

import { t } from '../copy/strings';
import { COLORS, RADII, SPACING } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES } from '../theme/typography';

const TICK_MS = 1000;

export interface FlightCardProps {
  readonly flight: PublicFlight;
  readonly originName: string;
  readonly destinationName: string;
  readonly unit?: 'imperial' | 'metric';
  /** `[M5-02]` Places the in-flight line may name. Left out, there is no line. */
  readonly places?: readonly DispatchPlace[];
  /** The current time, in epoch ms. Required rather than defaulted to
   * `Date.now` — `flightStateAt`'s own docstring is explicit that this must
   * come from the server-corrected clock, never the device's, so a caller
   * has to decide what "now" means rather than silently inheriting a device
   * clock that can be wrong or manually set. */
  readonly now: () => number;
}

/** One array for every card without places, so `memo` sees no change. */
const NO_PLACES: readonly DispatchPlace[] = [];

/**
 * `[M1-04]` Pure presentation over `flightStateAt`/`formatEta`/`formatDistance` —
 * it takes props and computes, it never fetches. Ticks once a second via
 * `setInterval` rather than every frame, so the countdown reads as a clock,
 * not an animation.
 *
 * Wrapped in `memo`: `M1-16`'s `FlightScreen` re-renders itself up to 60
 * times a second to drive the chart's marker, and without this, mounting
 * this card as a child re-runs its own `flightStateAt`/`formatEta`/
 * `formatDistance` work on every one of those frames too, even though its
 * props (`flight`, `originName`, `destinationName`, `unit`, `now`) stay
 * referentially stable across `FlightScreen`'s own re-renders — defeating
 * this component's whole reason for ticking on its own 1 Hz timer instead
 * of a frame loop 59 times out of 60.
 */
function FlightCardImpl({
  flight,
  originName,
  destinationName,
  unit = 'imperial',
  places = NO_PLACES,
  now,
}: FlightCardProps) {
  const [nowMs, setNowMs] = useState(() => now());

  // The interval is created once and never torn down for the life of the
  // component — reading `now` through a ref, rather than depending on it,
  // means a caller passing an inline `now={() => ...}` (a new function
  // identity every render) never causes the effect to restart before its
  // own 1000ms has elapsed, which would otherwise freeze the countdown.
  const nowRef = useRef(now);
  nowRef.current = now;

  useEffect(() => {
    const id = setInterval(() => setNowMs(nowRef.current()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  const state = flightStateAt(flight, nowMs);
  const locationNote = whereabouts(flight, places, nowMs, unit);
  // No flight has its weather on record (M5-02), so none is claimed.
  const note = locationNote === null ? null : t({ key: 'inFlight', locationNote, weatherNote: null });
  const label = t({
    key: 'flightCardLabel',
    originName,
    destinationName,
    timeLeft: formatEtaSpoken(state.remainingMs),
    distance: formatDistanceSpoken(flight.distanceKm, unit),
  });

  return (
    // `[M5-04]` One element to a screen reader, not three fragments. The time
    // left changes once a minute, so that is how often it is announced.
    <View
      style={styles.card}
      testID="flight-card"
      accessible
      role="group"
      accessibilityLiveRegion="polite"
      accessibilityLabel={note === null ? label : `${label} ${note}`}
    >
      <Text style={styles.route}>
        {originName} → {destinationName}
      </Text>
      <Text style={styles.eta}>🕊 {formatEta(state.remainingMs)}</Text>
      {note !== null && <Text style={styles.note}>{note}</Text>}
      <Text style={styles.distance}>{formatDistance(flight.distanceKm, unit)}</Text>
    </View>
  );
}

export const FlightCard = memo(FlightCardImpl);

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.paper,
    padding: SPACING.md,
    borderRadius: RADII.md,
  },
  route: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.subhead,
    marginBottom: SPACING.xs,
  },
  eta: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.numeric,
    // `[M5-08]` The one thing this screen is opened to find out.
    fontSize: FONT_SIZES.title1,
  },
  note: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.subhead,
    marginVertical: SPACING.xs,
  },
  distance: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.numeric,
    fontSize: FONT_SIZES.subhead,
  },
});
