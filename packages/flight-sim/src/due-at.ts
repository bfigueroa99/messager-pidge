/**
 * When a bird is due, for §5's "Sparrow is due home at 6:20 AM". A flight
 * lasts up to seven days, so a bare time would be ambiguous: the day is named
 * when it is not today — after the time, so the line reads on after "due home at".
 * §5's send-confirmed row puts the day first ("Due tomorrow, 2:14 PM"): that
 * is `formatDueDayFirst`, over the same `localTime` and `dayName`.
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

type OffsetMinutesAt = (epochMs: number) => number;

function finite(value: number, what: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`due-at: ${what} must be finite, got ${value}`);
}

/**
 * Days since 1970-01-01 to a proleptic Gregorian (year, month 0–11, day 1–31),
 * after Howard Hinnant's `civil_from_days`. No `Date`: time is a parameter
 * here, never ambient (the flight-sim lint rule).
 */
function civil(days: number): { year: number; month: number; day: number } {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const month = mp < 10 ? mp + 2 : mp - 10;
  // The era's year begins in March: January and February are the next one's.
  return { year: yoe + era * 400 + (month < 2 ? 1 : 0), month, day: doy - Math.floor((153 * mp + 2) / 5) + 1 };
}

/** The viewer's local day (days since 1970-01-01) and clock time at an instant. */
function localTime(atMs: number, offsetMinutesAt: OffsetMinutesAt): { day: number; clock: string } {
  finite(atMs, 'the time');
  const offset = offsetMinutesAt(atMs);
  finite(offset, 'the offset at that time');

  const localMs = atMs + offset * MIN;
  const day = Math.floor(localMs / DAY);
  const minuteOfDay = Math.floor((localMs - day * DAY) / MIN);

  const hours24 = Math.floor(minuteOfDay / 60);
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minutes = (minuteOfDay % 60).toString().padStart(2, '0');
  return { day, clock: `${hours12}:${minutes} ${hours24 < 12 ? 'AM' : 'PM'}` };
}

type DueDay = { readonly kind: 'today' } | { readonly kind: 'tomorrow' | 'weekday' | 'date'; readonly name: string };

function dayName(dueDay: number, today: number): DueDay {
  const days = dueDay - today;
  if (days === 0) return { kind: 'today' };
  if (days === 1) return { kind: 'tomorrow', name: 'tomorrow' };
  // 1970-01-01 was a Thursday.
  if (days < 7) return { kind: 'weekday', name: WEEKDAYS[(((dueDay + 4) % 7) + 7) % 7]! };
  const { month, day } = civil(dueDay);
  return { kind: 'date', name: `${MONTHS[month]} ${day}` };
}

function due(dueAtMs: number, nowMs: number, offsetMinutesAt: OffsetMinutesAt): { clock: string; day: DueDay } {
  const at = localTime(dueAtMs, offsetMinutesAt);
  const now = localTime(nowMs, offsetMinutesAt);
  if (dueAtMs < nowMs) throw new RangeError('due-at: dueAtMs is already past');
  return { clock: at.clock, day: dayName(at.day, now.day) };
}

export function formatDueAt(dueAtMs: number, nowMs: number, offsetMinutesAt: OffsetMinutesAt): string {
  const { clock, day } = due(dueAtMs, nowMs, offsetMinutesAt);
  if (day.kind === 'today') return clock;
  return day.kind === 'date' ? `${clock}, ${day.name}` : `${clock} ${day.name}`;
}

/** The clock time alone, in the viewer's own zone: §5's "Released 4:12 PM". */
export function formatClockTime(atMs: number, offsetMinutesAt: OffsetMinutesAt): string {
  return localTime(atMs, offsetMinutesAt).clock;
}

/** The day alone, in the viewer's own zone, for something long past (M4-03):
 * "December 22, 2026". The year is always there: letters are kept for years. */
export function formatDate(atMs: number, offsetMinutesAt: OffsetMinutesAt): string {
  const { year, month, day } = civil(localTime(atMs, offsetMinutesAt).day);
  return `${MONTHS[month]} ${day}, ${year}`;
}

/** When something happened, for §5's "at 11:41 PM" (M6-03): the day is named when it
 * is not today. A clock that is behind has it still to come, and says the same. */
export function formatPastAt(atMs: number, nowMs: number, offsetMinutesAt: OffsetMinutesAt): string {
  const { day, clock } = localTime(atMs, offsetMinutesAt);
  const daysAgo = localTime(nowMs, offsetMinutesAt).day - day;
  if (daysAgo === 0) return clock;
  return daysAgo === 1 ? `${clock} yesterday` : `${clock} on ${formatDate(atMs, offsetMinutesAt)}`;
}

/** `formatDueAt` with the day first, for §5's "Due tomorrow, 2:14 PM" (M5-02). */
export function formatDueDayFirst(dueAtMs: number, nowMs: number, offsetMinutesAt: OffsetMinutesAt): string {
  const { clock, day } = due(dueAtMs, nowMs, offsetMinutesAt);
  return day.kind === 'today' ? clock : `${day.name}, ${clock}`;
}
