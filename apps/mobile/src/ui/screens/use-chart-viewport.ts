import { useWindowDimensions } from 'react-native';
import { chartAndFeed, chartViewport, MAX_DISPATCHES, type Viewport } from '@pidge/flight-sim';

import { SPACING } from '../theme/tokens';
import { FONT_SIZES, LINE_HEIGHT_RATIO } from '../theme/typography';

/** Every line of text `FlightScreen` sets under the chart: its title, then
 * `FlightCard`'s route, time left, in-flight line and distance. */
const PANEL_TEXT_HEIGHT =
  (FONT_SIZES.footnote + FONT_SIZES.subhead + FONT_SIZES.title1 + FONT_SIZES.subhead + FONT_SIZES.subhead) *
  LINE_HEIGHT_RATIO;
/** The title's and the card's own padding, and the gaps between the lines. */
const PANEL_PADDING_HEIGHT = 4 * SPACING.md + 3 * SPACING.xs;

/** One line of the feed (`PassageFeed`), when it does not wrap. */
const FEED_LINE_HEIGHT = FONT_SIZES.subhead * LINE_HEIGHT_RATIO;

/**
 * The size to draw a full-window `FlightScreen`'s chart at: the window less
 * the text under it (M5-01). Text grows with the reader's own font size, so
 * `fontScale` counts. This is what the fit is computed from, not what keeps
 * the card on screen: `FlightMap` gives way in the layout if a font comes out
 * taller than this expects.
 */
export function useChartViewport(): Viewport {
  const { width, height, fontScale } = useWindowDimensions();
  return chartViewport({ width, height }, PANEL_TEXT_HEIGHT * fontScale + PANEL_PADDING_HEIGHT);
}

/** `[M6-04]` The same, for a `FlightScreen` with the feed under its card: how tall
 * the feed is, and what that leaves the chart. */
export function useChartAndFeed(): ReturnType<typeof chartAndFeed> {
  const { width, height, fontScale } = useWindowDimensions();
  const line = FEED_LINE_HEIGHT * fontScale + SPACING.xs;
  return chartAndFeed({ width, height }, PANEL_TEXT_HEIGHT * fontScale + PANEL_PADDING_HEIGHT, {
    least: line + SPACING.md,
    most: MAX_DISPATCHES * line + SPACING.md,
  });
}
