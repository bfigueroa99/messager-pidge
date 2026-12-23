import { placeOfDeath } from './columbarium';
import type { City } from './cities';

/**
 * One flight the caller sent, whatever became of it (M6-03). The query is the one
 * `supabase/tests/rls/sent-flight.test.ts` runs against the real policies. `died_at`
 * is the bird's, not the flight's: a bird that arrived may have died on its way home
 * since, so it means nothing here unless `outcome` is `died`.
 */
export interface SentFlightRow {
  readonly outcome: 'pending' | 'delivered' | 'died';
  readonly landed_at: string | null;
  readonly died_at: string | null;
  readonly origin_lat: number;
  readonly origin_lon: number;
  readonly dest_lat: number;
  readonly dest_lon: number;
  readonly departs_at: string;
  readonly arrives_at: string;
  readonly recipient_name: string | null;
  readonly bird_name: string | null;
}

export type SentFlightEnd =
  | {
      readonly outcome: 'delivered';
      readonly atMs: number;
      readonly birdName: string | null;
      readonly recipientName: string;
    }
  | { readonly outcome: 'died'; readonly atMs: number; readonly birdName: string; readonly place: string };

/** `null` until the row says all that is told: which it was, when, and for a bird that
 * fell, where. */
export function toSentFlightEnd(row: SentFlightRow, cities: readonly City[]): SentFlightEnd | null {
  const { outcome, landed_at, died_at, bird_name, recipient_name } = row;
  const atMs = Date.parse((outcome === 'delivered' ? landed_at : outcome === 'died' ? died_at : null) ?? '');
  if (!Number.isFinite(atMs)) return null;
  if (outcome === 'delivered') {
    return recipient_name === null ? null : { outcome, atMs, birdName: bird_name, recipientName: recipient_name };
  }
  const place = died_at === null ? null : placeOfDeath({ ...row, died_at }, cities);
  return place === null || bird_name === null ? null : { outcome: 'died', atMs, birdName: bird_name, place };
}
