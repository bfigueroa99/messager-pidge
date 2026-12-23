import type { AtlasRow } from './atlas';

/** Reads the routes the caller's birds have flown (`public.atlas`, M6-05). */
export interface AtlasDeps {
  list(): Promise<readonly AtlasRow[]>;
}

/**
 * No Supabase client is wired into the mobile app (M1-11, blocked on Q-002),
 * so every read rejects rather than returning nothing — "no route has been flown"
 * would be a false statement about somebody's birds.
 */
export const realAtlasDeps: AtlasDeps = {
  list() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
};

/** A test double returning `rows`, or rejecting when `rows` is an Error. */
export function createFakeAtlasDeps(rows: readonly AtlasRow[] | Error): AtlasDeps {
  return {
    list() {
      return rows instanceof Error ? Promise.reject(rows) : Promise.resolve(rows);
    },
  };
}
