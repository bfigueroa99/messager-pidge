import type { SentFlightRow } from './sent-flight';

export interface SentFlightDeps {
  /** One of the caller's own flights, or `null` when there is none by that id. */
  read(flightId: string): Promise<SentFlightRow | null>;
}

/** No Supabase client is wired into the mobile app (M1-11, blocked on Q-002), so this
 * rejects: nothing is known of any bird, which is not the same as nothing to know. */
export const realSentFlightDeps: SentFlightDeps = {
  read() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
};
