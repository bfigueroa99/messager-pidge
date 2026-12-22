/**
 * When a bird is due, for §5's "Sparrow is due home at 6:20 AM". A flight
 * lasts up to seven days, so a bare time would be ambiguous: the day is named
 * when it is not today — after the time, so the line reads on after "due home at".
 * §5's send-confirmed row puts the day first ("Due tomorrow, 2:14 PM"); do
 * not reuse this for that line without changing the order.
 *
 *   later today        "6:20 AM"
 *   tomorrow           "6:20 AM tomorrow"
 *   within six days    "6:20 AM Thursday"
 *   further            "6:20 AM, December 29"
 *
 * Pure: the viewer's time zone comes in as `offsetMinutesAt(epochMs)` —
 * minutes east of UTC at that instant (the negation of JavaScript's
 * `getTimezoneOffset()`), so a clock change between now and the due time is
 * honoured. Never a countdown, never a percentage (§6).
 */

const MIN = 60_000;
const DAY = 24 * 60 * MIN;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

function finite(value: number, what: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`formatDueAt: ${what} must be finite, got ${value}`);
}

/**
 * Days since 1970-01-01 to a proleptic Gregorian (month 0–11, day 1–31),
 * after Howard Hinnant's `civil_from_days`. No `Date`: time is a parameter
 * here, never ambient (the flight-sim lint rule).
 */
function civil(days: number): { month: number; day: number } {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  return { month: mp < 10 ? mp + 2 : mp - 10, day: doy - Math.floor((153 * mp + 2) / 5) + 1 };
}

export function formatDueAt(
  dueAtMs: number,
  nowMs: number,
  offsetMinutesAt: (epochMs: number) => number,
): string {
  finite(dueAtMs, 'dueAtMs');
  finite(nowMs, 'nowMs');
  if (dueAtMs < nowMs) throw new RangeError('formatDueAt: dueAtMs is already past');
  const dueOffset = offsetMinutesAt(dueAtMs);
  const nowOffset = offsetMinutesAt(nowMs);
  finite(dueOffset, 'offset at dueAtMs');
  finite(nowOffset, 'offset at nowMs');

  const dueLocalMs = dueAtMs + dueOffset * MIN;
  const dueDay = Math.floor(dueLocalMs / DAY);
  const nowDay = Math.floor((nowMs + nowOffset * MIN) / DAY);
  const minuteOfDay = Math.floor((dueLocalMs - dueDay * DAY) / MIN);

  const hours24 = Math.floor(minuteOfDay / 60);
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = (minuteOfDay % 60).toString().padStart(2, '0');
  const time = `${hours12}:${minutes} ${hours24 < 12 ? 'AM' : 'PM'}`;

  const days = dueDay - nowDay;

  if (days === 0) return time;
  if (days === 1) return `${time} tomorrow`;
  // 1970-01-01 was a Thursday.
  if (days < 7) return `${time} ${WEEKDAYS[(((dueDay + 4) % 7) + 7) % 7]}`;
  const { month, day } = civil(dueDay);
  return `${time}, ${MONTHS[month]} ${day}`;
}
