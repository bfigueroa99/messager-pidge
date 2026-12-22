import type { LoftRow } from './loft';

/** Reads the caller's three birds and when each is back. */
export interface LoftDeps {
  list(): Promise<readonly LoftRow[]>;
}

/**
 * No Supabase client is wired into the mobile app (M1-11, blocked on Q-002),
 * so every read rejects rather than returning an empty loft — "the loft is
 * empty" would be a false statement about someone's birds.
 */
export const realLoftDeps: LoftDeps = {
  list() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
};

/** A test double returning `rows`, or rejecting when `rows` is an Error. */
export function createFakeLoftDeps(rows: readonly LoftRow[] | Error): LoftDeps {
  return {
    list() {
      return rows instanceof Error ? Promise.reject(rows) : Promise.resolve(rows);
    },
  };
}
