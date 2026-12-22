import { useWindowDimensions } from 'react-native';
import { chartViewport, type Viewport } from '@pidge/flight-sim';

import { SPACING } from '../theme/tokens';
import { FONT_SIZES, LINE_HEIGHT_RATIO } from '../theme/typography';

/** Every line of text `FlightScreen` sets under the chart: its title, then
 * `FlightCard`'s route, time left and distance. */
const PANEL_TEXT_HEIGHT =
  (FONT_SIZES.footnote + FONT_SIZES.footnote + FONT_SIZES.title2 + FONT_SIZES.body) * LINE_HEIGHT_RATIO;
/** The title's and the card's own padding, and the gap under the route. */
const PANEL_PADDING_HEIGHT = 4 * SPACING.md + SPACING.xs;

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
