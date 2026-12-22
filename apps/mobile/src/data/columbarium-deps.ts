import type { ColumbariumRow } from './columbarium';

/** Reads the caller's Columbarium (`public.columbarium`, M2-03). */
export interface ColumbariumDeps {
  list(): Promise<readonly ColumbariumRow[]>;
}

/**
 * No Supabase client is wired into the mobile app (M1-11, blocked on Q-002),
 * so, like `realResolutionDeps`, every read rejects rather than returning an
 * empty list — an empty Columbarium would be a false "no bird has been lost".
 */
export const realColumbariumDeps: ColumbariumDeps = {
  list() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
};

/** A test double returning `rows`, or rejecting when `rows` is an Error. */
export function createFakeColumbariumDeps(rows: readonly ColumbariumRow[] | Error): ColumbariumDeps {
  return {
    list() {
      return rows instanceof Error ? Promise.reject(rows) : Promise.resolve(rows);
    },
  };
}
