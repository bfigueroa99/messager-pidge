import type { LetterRow } from './letters';

/** Reads the letters that have arrived for the caller. */
export interface LettersDeps {
  list(): Promise<readonly LetterRow[]>;
}

/**
 * No Supabase client is wired into the mobile app (M1-11, blocked on Q-002),
 * so every read rejects rather than returning nothing — "no pigeon has arrived"
 * would be a false statement about somebody's letters.
 */
export const realLettersDeps: LettersDeps = {
  list() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
};

/** A test double returning `rows`, or rejecting when `rows` is an Error. */
export function createFakeLettersDeps(rows: readonly LetterRow[] | Error): LettersDeps {
  return {
    list() {
      return rows instanceof Error ? Promise.reject(rows) : Promise.resolve(rows);
    },
  };
}
