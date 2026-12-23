import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  arcSegments,
  computeFit,
  endLabelPaddingRatio,
  flightStateAt,
  formatEtaSpoken,
  maxZoomForMinVisibleKmWithFit,
  projectPointWithFit,
  projectSegmentsWithFit,
  type DispatchPlace,
  type PublicFlight,
  type Viewport,
} from '@pidge/flight-sim';

import { APP_NAME } from '../../config/app-name';
import { t } from '../copy/strings';
import { ScreenTitle } from '../ScreenTitle';
import { COLORS, SPACING } from '../theme/tokens';
import { FONT_SIZES } from '../theme/typography';
import { useReducedMotion } from '../use-reduced-motion';
import { FlightCard } from './FlightCard';
import { END_LABEL_FONT_SIZE, END_LABEL_GAP, FlightMap } from './FlightMap';
import { PassageFeed, type PassageFeedProps } from './PassageFeed';

const TICK_MS = 1000;
/** Matches the `flight-map` dev story's own margin (`M1-13`) — the same
 * visual padding regardless of route length, per `M1-12`'s guarantee. A chart
 * too short to name both ends inside it takes more (`M5-08`).
 * Exported so tests assert against this screen's own value rather than a
 * second, independently hand-copied literal that could silently drift from
 * it. */
export const PADDING_RATIO = 0.1;
/** `M1-17`'s pinch-to-zoom floor — `PRODUCT.md` §9's promise that this app
 * never holds a precise location, enforced at the chart itself: the user can
 * never pinch in far enough to see less than this many kilometres. */
export const MIN_VISIBLE_KM = 25;

export interface FlightScreenProps {
  readonly flight: PublicFlight;
  readonly originName: string;
  readonly destinationName: string;
  readonly viewport: Viewport;
  readonly unit?: 'imperial' | 'metric';
  /** Places the in-flight line may name — see `FlightCard`. Keep the array the
   * same between renders: this screen draws up to 60 times a second, and a new
   * one each time would make the card do so too. */
  readonly places?: readonly DispatchPlace[];
  /** `[M6-04]` Whose clock the feed under the card is read by, and how tall it may
   * be (`useChartAndFeed`). Left out, or with no `places`, there is no feed. */
  readonly feed?: Pick<PassageFeedProps, 'offsetMinutesAt' | 'height'>;
  /** The current time, in epoch ms — the server-corrected clock, never
   * `Date.now()` read from inside this component. Same contract as
   * `FlightCard`'s own required `now` prop. */
  readonly now: () => number;
  /** When true, the marker throttles to `FlightCard`'s own 1 Hz tick instead
   * of a per-frame loop — it never hides the marker, only slows how often it
   * refreshes. Left out, it follows the system's own "reduce motion" setting
   * (`[M5-04]`), so no caller can forget to pass it. */
  readonly reducedMotion?: boolean;
}

/**
 * `[M1-16]` Assembles the flight-in-progress screen: full-bleed `FlightMap`,
 * a title, `FlightCard`, and a live bird marker positioned by `M1-15`'s
 * `projectPoint`. This component computes nothing about the flight itself —
 * `flightStateAt`, `arcSegments`, `projectSegments` and `projectPoint` (all
 * pure `@pidge/flight-sim` functions) own every number; it only decides how
 * often to re-sample `now()` and hands the result to `FlightMap`/`FlightCard`
 * to draw, per `CLAUDE.md`'s layering rule.
 *
 * The initial marker position comes from a lazily-initialized `nowMs`
 * (`useState(() => now())`), so a flight mounted after `arrivesAtMs` renders
 * at rest at the destination on its very first frame — there is no separate
 * "arrived" branch and no entry animation to suppress, because every render
 * (including the first) recomputes `flightStateAt` fresh from `now()` rather
 * than animating from a stored or default position.
 */
export function FlightScreen({
  flight,
  originName,
  destinationName,
  viewport,
  unit = 'imperial',
  places,
  feed,
  now,
  reducedMotion: reducedMotionProp,
}: FlightScreenProps) {
  const systemReducedMotion = useReducedMotion();
  const reducedMotion = reducedMotionProp ?? systemReducedMotion;
  const [nowMs, setNowMs] = useState(() => now());

  // Read through refs, not effect deps, so a caller passing a fresh `now`
  // closure every render (unavoidable with an inline arrow function) never
  // tears down and restarts the loop before it has produced a tick — the
  // same care `FlightCard`'s own interval takes, which this item's own "Read
  // first" note calls out as required here too.
  const nowRef = useRef(now);
  nowRef.current = now;

  useEffect(() => {
    // Ticks once more and reports whether the flight has now arrived — once
    // it has, `flightStateAt` pins the bird at the destination forever, so
    // continuing to reschedule a frame (or a 1 Hz interval) after that point
    // would only burn CPU/battery for a value that can never change again.
    function tick(): boolean {
      const nextNowMs = nowRef.current();
      setNowMs(nextNowMs);
      return nextNowMs >= flight.arrivesAtMs;
    }

    if (reducedMotion) {
      const id = setInterval(() => {
        if (tick()) clearInterval(id);
      }, TICK_MS);
      return () => clearInterval(id);
    }

    let frameId = requestAnimationFrame(function frameLoop() {
      if (!tick()) {
        frameId = requestAnimationFrame(frameLoop);
      }
    });
    return () => cancelAnimationFrame(frameId);
  }, [reducedMotion, flight.arrivesAtMs]);

  const state = flightStateAt(flight, nowMs);
  // Memoized: the route's geometry never changes for the life of a mounted
  // flight, only the marker's own position does (every tick, below) — without
  // this, `arcSegments`' great-circle interpolation and `projectSegments`'
  // fit derivation would both re-run on every single frame for identical
  // input.
  const rawSegments = useMemo(
    () => arcSegments(flight.origin, flight.destination),
    [flight.origin.lat, flight.origin.lon, flight.destination.lat, flight.destination.lon],
  );
  // The one scale/origin derivation `projectedSegments`, `markerPoint` and
  // `maxZoom` below all fit against — computed once per route/viewport
  // rather than three times (once per consumer) for the same inputs, which
  // matters once the marker's own re-render happens up to 60x/sec.
  const fit = useMemo(
    () =>
      computeFit(
        rawSegments,
        viewport,
        endLabelPaddingRatio(viewport, END_LABEL_FONT_SIZE, END_LABEL_GAP, PADDING_RATIO),
      ),
    [rawSegments, viewport.width, viewport.height],
  );
  const projectedSegments = useMemo(() => projectSegmentsWithFit(rawSegments, fit), [rawSegments, fit]);
  const markerPoint = projectPointWithFit(state.position, fit);
  const maxZoom = useMemo(
    () => maxZoomForMinVisibleKmWithFit(fit, viewport, MIN_VISIBLE_KM),
    [fit, viewport.width, viewport.height],
  );

  return (
    <View style={styles.screen} testID="flight-screen">
      <FlightMap
        segments={projectedSegments}
        viewport={viewport}
        progress={state.progress}
        markerPoint={markerPoint}
        maxZoom={maxZoom}
        ends={[originName, destinationName]}
        accessibilityLabel={t({
          key: 'flightMapLabel',
          originName,
          destinationName,
          timeLeft: formatEtaSpoken(state.remainingMs),
        })}
      />
      <ScreenTitle style={styles.title} testID="flight-title">
        {APP_NAME}
      </ScreenTitle>
      <FlightCard
        flight={flight}
        originName={originName}
        destinationName={destinationName}
        unit={unit}
        places={places}
        now={now}
      />
      {feed !== undefined && places !== undefined && (
        <PassageFeed
          flight={flight}
          places={places}
          now={now}
          offsetMinutesAt={feed.offsetMinutesAt}
          height={feed.height}
          unit={unit}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.paper,
  },
  title: {
    fontSize: FONT_SIZES.footnote,
    padding: SPACING.md,
    marginBottom: 0,
  },
});
