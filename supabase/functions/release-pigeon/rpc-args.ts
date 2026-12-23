import type { ReleaseArgs } from './handler';

/** What `release_pigeon` (`0006_release_guards.sql`) takes, by name. */
export interface ReleaseRpcArgs {
  readonly p_conversation_id: string;
  readonly p_sender_id: string;
  readonly p_recipient_id: string;
  readonly p_body: string;
  readonly p_origin_lat: number;
  readonly p_origin_lon: number;
  readonly p_dest_lat: number;
  readonly p_dest_lon: number;
  readonly p_distance_km: number;
  readonly p_bearing_deg: number;
  readonly p_speed_kmh: number;
  readonly p_duration_ms: number;
  readonly p_seed: number;
  readonly p_outcome: string;
  readonly p_death_fraction: number | null;
  readonly p_death_lat: number | null;
  readonly p_death_lon: number | null;
  readonly p_cause: string | null;
  readonly p_pigeon_id: string | null;
  readonly p_sim_version: number;
}

/**
 * A release as the database is asked for it (M0-28). Here and not in
 * `index.ts`, which no test can import.
 *
 * `p_duration_ms` is a `bigint`, and PostgREST reads arguments out of JSON:
 * a duration with a fraction, which is what the engine plans, is refused
 * outright. Rounded up, because a wait is never shortened (PRODUCT.md §8).
 */
export function toReleaseRpcArgs({ plan, ...args }: ReleaseArgs): ReleaseRpcArgs {
  const { pub, secret } = plan;
  return {
    p_conversation_id: args.conversationId,
    p_sender_id: args.senderId,
    p_recipient_id: args.recipientId,
    p_body: args.body,
    p_origin_lat: pub.origin.lat,
    p_origin_lon: pub.origin.lon,
    p_dest_lat: pub.destination.lat,
    p_dest_lon: pub.destination.lon,
    p_distance_km: pub.distanceKm,
    p_bearing_deg: pub.initialBearingDeg,
    p_speed_kmh: pub.effectiveSpeedKmh,
    p_duration_ms: Math.ceil(pub.arrivesAtMs - pub.departsAtMs),
    p_seed: args.seed,
    p_outcome: secret.outcome,
    p_death_fraction: secret.deathFraction,
    p_death_lat: secret.deathPoint?.lat ?? null,
    p_death_lon: secret.deathPoint?.lon ?? null,
    p_cause: secret.cause,
    p_pigeon_id: args.pigeonId,
    p_sim_version: pub.simVersion,
  };
}
