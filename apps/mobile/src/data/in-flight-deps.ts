import type { InFlightRow } from './in-flight';

/**
 * Reads the caller's own birds in the air: flights they sent, never ones on
 * their way to them. Whether a recipient may know a bird is coming is Q-007,
 * and not for this list to settle.
 */
export interface InFlightDeps {
  list(): Promise<readonly InFlightRow[]>;
}

/**
 * No Supabase client is wired into the mobile app (M1-11, blocked on Q-002),
 * so every read rejects rather than returning an empty list — "no bird is in
 * the air" would be a false statement about someone's birds.
 */
export const realInFlightDeps: InFlightDeps = {
  list() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
};

/** A test double returning `rows`, or rejecting when `rows` is an Error. */
export function createFakeInFlightDeps(rows: readonly InFlightRow[] | Error): InFlightDeps {
  return {
    list() {
      return rows instanceof Error ? Promise.reject(rows) : Promise.resolve(rows);
    },
  };
}
