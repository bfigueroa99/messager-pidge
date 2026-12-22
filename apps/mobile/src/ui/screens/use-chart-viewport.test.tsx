import { render } from '@testing-library/react';
import { Dimensions } from 'react-native';

import { FONT_SIZES, LINE_HEIGHT_RATIO } from '../theme/typography';
import { useChartViewport } from './use-chart-viewport';

const HEIGHT = 844;

/** What is left of the window for the text under the chart. */
function reservedAt(fontScale: number): number {
  jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: HEIGHT, scale: 1, fontScale });
  let height = Number.NaN;
  function Probe() {
    height = useChartViewport().height;
    return null;
  }
  render(<Probe />).unmount();
  return HEIGHT - height;
}

describe('the room the chart leaves', () => {
  afterEach(() => jest.restoreAllMocks());

  it('[M5-01] a reader with larger text is left the room that text takes', () => {
    // The title, the route, the time left, where the bird is, the distance.
    const { footnote, subhead, title1 } = FONT_SIZES;
    const lines = (footnote + subhead + title1 + subhead + subhead) * LINE_HEIGHT_RATIO;
    expect(reservedAt(1)).toBeGreaterThan(lines);
    expect(reservedAt(2) - reservedAt(1)).toBeCloseTo(lines, 5);
    expect(reservedAt(3) - reservedAt(1)).toBeCloseTo(2 * lines, 5);
  });
});
