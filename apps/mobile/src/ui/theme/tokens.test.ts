import { contrastRatio } from './__fixtures__/contrast';
import { COLORS } from './tokens';

/** WCAG 2.2 AA: 1.4.3 for text under 24 px, 1.4.11 for what marks a control. */
const TEXT = 4.5;
const CONTROL = 3;

describe('colour tokens', () => {
  it('[M5-03] the ratio is the one WCAG defines', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBe(1);
    // WCAG's own best-known boundary grey on white.
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });

  it('[M5-03] every colour text is set in is legible on the screen behind it', () => {
    expect(contrastRatio(COLORS.alarm, COLORS.paper)).toBeGreaterThanOrEqual(TEXT);
    expect(contrastRatio(COLORS.ink, COLORS.paper)).toBeGreaterThanOrEqual(TEXT);
  });

  it('[M5-03] the edge of a field or a button can be seen', () => {
    expect(contrastRatio(COLORS.controlBorder, COLORS.paper)).toBeGreaterThanOrEqual(CONTROL);
  });

  it('[M5-08] the names on the chart are legible on the water', () => {
    expect(contrastRatio(COLORS.ink, COLORS.chartWater)).toBeGreaterThanOrEqual(TEXT);
  });

  it('[M5-03] the route and the bird can be seen on the water', () => {
    expect(contrastRatio(COLORS.bird, COLORS.chartWater)).toBeGreaterThanOrEqual(CONTROL);
  });
});
