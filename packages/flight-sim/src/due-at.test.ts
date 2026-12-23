import { formatDate, formatClockTime, formatDueAt, formatDueDayFirst, formatPastAt } from './due-at';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
// Tuesday 22 December 2026, 09:00 UTC.
const NOW = Date.UTC(2026, 11, 22, 9, 0);
const utc = () => 0;

describe('formatDueAt', () => {
  it('[M3-04] a bird due later today reads as a bare time', () => {
    expect(formatDueAt(Date.UTC(2026, 11, 22, 18, 20), NOW, utc)).toBe('6:20 PM');
    expect(formatDueAt(Date.UTC(2026, 11, 22, 9, 5), NOW, utc)).toBe('9:05 AM');
  });

  it('[M3-04] noon and midnight read as 12, never 0', () => {
    expect(formatDueAt(Date.UTC(2026, 11, 22, 12, 0), NOW, utc)).toBe('12:00 PM');
    expect(formatDueAt(Date.UTC(2026, 11, 23, 0, 0), NOW, utc)).toBe('12:00 AM tomorrow');
  });

  it('[M3-04] a bird due tomorrow, within the week, or later says which day', () => {
    expect(formatDueAt(Date.UTC(2026, 11, 23, 6, 20), NOW, utc)).toBe('6:20 AM tomorrow');
    expect(formatDueAt(Date.UTC(2026, 11, 24, 6, 20), NOW, utc)).toBe('6:20 AM Thursday');
    expect(formatDueAt(Date.UTC(2026, 11, 28, 6, 20), NOW, utc)).toBe('6:20 AM Monday');
    // Seven days on is the same weekday as today: it names the date instead.
    expect(formatDueAt(Date.UTC(2026, 11, 29, 6, 20), NOW, utc)).toBe('6:20 AM, December 29');
  });

  it('[M3-04] the date is right across a new year and a leap day', () => {
    expect(formatDueAt(Date.UTC(2027, 0, 1, 6, 20), Date.UTC(2026, 11, 27, 6, 0), utc)).toBe('6:20 AM Friday');
    expect(formatDueAt(Date.UTC(2027, 0, 3, 6, 20), Date.UTC(2026, 11, 27, 6, 0), utc)).toBe('6:20 AM, January 3');
    expect(formatDueAt(Date.UTC(2028, 1, 29, 6, 20), Date.UTC(2028, 1, 21, 6, 0), utc)).toBe('6:20 AM, February 29');
    expect(formatDueAt(Date.UTC(2028, 2, 1, 6, 20), Date.UTC(2028, 1, 21, 6, 0), utc)).toBe('6:20 AM, March 1');
    expect(formatDueAt(Date.UTC(1969, 11, 31, 23, 59), Date.UTC(1969, 11, 22, 0, 0), utc)).toBe('11:59 PM, December 31');
  });

  it('[M3-04] the day is the viewer\'s local day, from the offset at each instant', () => {
    // UTC−8: 09:00 UTC on the 22nd is 1:00 AM local on the 22nd; 07:00 UTC on
    // the 23rd is 11:00 PM local on the 22nd — still today.
    const la = () => -8 * 60;
    expect(formatDueAt(Date.UTC(2026, 11, 23, 7, 0), NOW, la)).toBe('11:00 PM');
    // UTC+9: 16:00 UTC on the 22nd is 1:00 AM on the 23rd local — tomorrow.
    const tokyo = () => 9 * 60;
    expect(formatDueAt(Date.UTC(2026, 11, 22, 16, 0), NOW, tokyo)).toBe('1:00 AM tomorrow');
    // A clock change between now and the due time uses the due time's offset.
    const dst = (ms: number) => (ms < NOW + DAY ? 0 : 60);
    expect(formatDueAt(Date.UTC(2026, 11, 24, 5, 20), NOW, dst)).toBe('6:20 AM Thursday');
  });

  it('[M3-04] a time already past, or not a time at all, is refused', () => {
    expect(() => formatDueAt(NOW - 1, NOW, utc)).toThrow(RangeError);
    expect(() => formatDueAt(Number.NaN, NOW, utc)).toThrow(RangeError);
    expect(() => formatDueAt(NOW + HOUR, Number.POSITIVE_INFINITY, utc)).toThrow(RangeError);
    expect(() => formatDueAt(NOW + HOUR, NOW, () => Number.NaN)).toThrow(RangeError);
  });
});

describe('formatClockTime and formatDueDayFirst', () => {
  it('[M5-02] read as the two halves of "Released 4:12 PM. Due tomorrow, 2:14 PM."', () => {
    const released = Date.UTC(2026, 11, 22, 16, 12);
    expect(formatClockTime(released, utc)).toBe('4:12 PM');
    expect(formatDueDayFirst(Date.UTC(2026, 11, 23, 14, 14), released, utc)).toBe('tomorrow, 2:14 PM');
  });

  it('[M5-02] name the day first whenever there is one to name', () => {
    expect(formatDueDayFirst(Date.UTC(2026, 11, 22, 18, 20), NOW, utc)).toBe('6:20 PM');
    expect(formatDueDayFirst(Date.UTC(2026, 11, 24, 6, 20), NOW, utc)).toBe('Thursday, 6:20 AM');
    expect(formatDueDayFirst(Date.UTC(2026, 11, 29, 6, 20), NOW, utc)).toBe('December 29, 6:20 AM');
  });

  it('[M5-02] are in the viewer\'s own time, and refuse a time that is not one', () => {
    const tokyo = () => 9 * 60;
    expect(formatClockTime(Date.UTC(2026, 11, 22, 16, 0), tokyo)).toBe('1:00 AM');
    expect(formatDueDayFirst(Date.UTC(2026, 11, 22, 16, 0), NOW, tokyo)).toBe('tomorrow, 1:00 AM');
    expect(() => formatClockTime(Number.NaN, utc)).toThrow(RangeError);
    expect(() => formatDueDayFirst(NOW - 1, NOW, utc)).toThrow(RangeError);
  });
});

describe('formatDate', () => {
  it('[M4-03] names the day, the month and the year, where the reader is', () => {
    const lateEvening = Date.UTC(2026, 11, 31, 23, 30);
    expect(formatDate(lateEvening, utc)).toBe('December 31, 2026');
    expect(formatDate(lateEvening, () => 60)).toBe('January 1, 2027');
    expect(() => formatDate(Number.NaN, utc)).toThrow(RangeError);
  });

  it('[M4-03] agrees with the calendar on every day of thirty years', () => {
    for (let at = Date.UTC(2010, 0, 1); at < Date.UTC(2040, 0, 1); at += 24 * HOUR) {
      const date = new Date(at);
      const expected = date.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
      if (formatDate(at, utc) !== expected) throw new Error(`${formatDate(at, utc)} is not ${expected}`);
    }
  });
});

describe('formatPastAt', () => {
  it('[M6-03] names the day of what is over, unless it was today', () => {
    const at = Date.UTC(2026, 11, 22, 23, 41);
    expect(formatPastAt(at, at + 10 * 60_000, utc)).toBe('11:41 PM');
    expect(formatPastAt(at, at + HOUR, utc)).toBe('11:41 PM yesterday');
    expect(formatPastAt(at, at + 25 * HOUR, utc)).toBe('11:41 PM on December 22, 2026');
    // Where the reader is, both are the same day.
    expect(formatPastAt(at, at + HOUR, () => 60)).toBe('12:41 AM');
    // On a clock that is an hour behind, it has yet to happen.
    expect(formatPastAt(at + HOUR, at, utc)).toBe('12:41 AM on December 23, 2026');
  });
});
