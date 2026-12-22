/**
 * WCAG 2.2's contrast ratio between two `#rrggbb` colours (1 to 21), so the
 * tokens can be held to it by a test (M5-03). Test-only: no screen computes a
 * colour.
 */
function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

export function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (lighter! + 0.05) / (darker! + 0.05);
}

/** `rgb(1, 2, 3)` or `rgba(1, 2, 3, 1.00)`, as the DOM reports a colour. */
export function toHex(css: string): string {
  const channels = css.match(/[\d.]+/g)!.slice(0, 3);
  return `#${channels.map((c) => Number(c).toString(16).padStart(2, '0')).join('')}`;
}
