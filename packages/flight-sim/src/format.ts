const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

type EtaUnit = 'day' | 'hour' | 'minute';
type EtaPart = readonly [count: number, unit: EtaUnit];

/** The time left as at most two units, largest first, a zero remainder left
 * out. Empty in the final minute. One breakdown behind both the abbreviated
 * and the spoken form, so what is read aloud is what is on the screen. */
function etaParts(remainingMs: number): readonly EtaPart[] {
  if (remainingMs < MINUTE) return [];
  const parts: EtaPart[] =
    remainingMs >= DAY
      ? [
          [Math.floor(remainingMs / DAY), 'day'],
          [Math.floor((remainingMs % DAY) / HOUR), 'hour'],
        ]
      : [
          [Math.floor(remainingMs / HOUR), 'hour'],
          [Math.floor((remainingMs % HOUR) / MINUTE), 'minute'],
        ];
  return parts.filter(([count]) => count > 0);
}

/**
 * ETA copy, matching the original's register: "1d 2h away", "6h 40m away",
 * "18m away", "arriving".
 *
 * Never a percentage and never a progress figure — the app shows time and
 * distance, because those are things a bird actually has left to cover.
 */
export function formatEta(remainingMs: number): string {
  const parts = etaParts(remainingMs);
  if (parts.length === 0) return 'arriving';
  return `${parts.map(([count, unit]) => `${count}${unit[0]}`).join(' ')} away`;
}

function plural(count: number, unit: string, shown: string = count.toString()): string {
  return `${shown} ${unit}${count === 1 ? '' : 's'}`;
}

function inWords(parts: readonly EtaPart[]): string {
  return parts.map(([count, unit]) => plural(count, unit)).join(' ');
}

/** `formatEta` in whole words, for a screen reader: "1 day 2 hours away",
 * "18 minutes away", "arriving" (M5-04). Read aloud, "6h 40m" is letters. */
export function formatEtaSpoken(remainingMs: number): string {
  const parts = etaParts(remainingMs);
  if (parts.length === 0) return 'arriving';
  return `${inWords(parts)} away`;
}

/**
 * How long a flight that has not left yet will take, to put after "about"
 * (M5-07): "1 day", "6 hours 40 minutes". Rounded, where `formatEta` cuts off:
 * a countdown may not run ahead of the clock, but an estimate that drops 47
 * minutes is just wrong. To the hour from a day up, to ten minutes from an
 * hour up, and to the minute below that — never nothing.
 */
export function formatAboutDuration(durationMs: number): string {
  const step = durationMs >= DAY ? HOUR : durationMs >= HOUR ? 10 * MINUTE : MINUTE;
  const rounded = Math.max(MINUTE, Math.round(durationMs / step) * step);
  return inWords(etaParts(rounded));
}

export const KM_PER_MILE = 1.609344;

function withThousands(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** "3,376 mi" or "5,433 km". No decimals — a pigeon is not a GPS. */
export function formatDistance(km: number, unit: 'imperial' | 'metric'): string {
  return unit === 'imperial'
    ? `${withThousands(km / KM_PER_MILE)} mi`
    : `${withThousands(km)} km`;
}

/** `formatDistance` in whole words, for a screen reader: "3,376 miles". */
export function formatDistanceSpoken(km: number, unit: 'imperial' | 'metric'): string {
  const distance = Math.round(unit === 'imperial' ? km / KM_PER_MILE : km);
  return plural(distance, unit === 'imperial' ? 'mile' : 'kilometer', withThousands(distance));
}
