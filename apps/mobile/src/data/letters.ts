import { formatDate } from '@pidge/flight-sim';

/** One row of `public.letters` (`supabase/migrations/0028_letters.sql`): a letter
 * whose bird has landed. The database has no row for any other. */
export interface LetterRow {
  readonly flight_id: string;
  readonly sender_name: string;
  readonly arrives_at: string;
  readonly body: string;
}

export interface Letter {
  readonly id: string;
  readonly senderName: string;
  /** The day it arrived, where the reader is. */
  readonly arrivedOn: string;
  readonly body: string;
}

/** In the order the database gives them: the newest first. */
export function toLetters(rows: readonly LetterRow[], offsetMinutesAt: (epochMs: number) => number): Letter[] {
  return rows.map((row) => ({
    id: row.flight_id,
    senderName: row.sender_name,
    arrivedOn: formatDate(Date.parse(row.arrives_at), offsetMinutesAt),
    body: row.body,
  }));
}
