/**
 * Spread onto whatever says that something did not work, so it is announced
 * when it appears instead of waiting to be found (`[M5-05]`, WCAG 4.1.3).
 * Both props are needed: the role is what a browser acts on, the live region
 * is what Android does.
 */
export const ALERT = { accessibilityRole: 'alert', accessibilityLiveRegion: 'assertive' } as const;
