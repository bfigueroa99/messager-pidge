import type { LoftForm } from '@pidge/flight-sim';

/** What `open_loft` (0016) can come to, short of the loft being unreachable. */
export type OpenLoftResult =
  | 'opened'
  /** It raised "this loft is already open": by an earlier press whose answer was
   * lost, or on another device. Its birds may not be the ones just named. */
  | 'alreadyOpen'
  /** The unique index on `lower(handle)` refused it (23505). */
  | 'handleTaken';

export interface OpenLoftDeps {
  /** Takes the form tidied and without faults. Rejects when nobody knows whether
   * the loft was opened; asking again is safe. The real one (M1-11) must map the
   * two refusals above and not reject with them. */
  openLoft(loft: LoftForm): Promise<OpenLoftResult>;
}

/** No Supabase client is wired into the mobile app (M1-11, blocked on Q-002), so
 * this rejects, and never says that a loft is open when none is. */
export const realOpenLoftDeps: OpenLoftDeps = {
  openLoft() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
};
