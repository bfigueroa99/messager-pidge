import { DEFAULT_CONDITIONS, HOME_REST_MS, SIM_VERSION } from './constants';
import { bearingDeg, haversineKm, interpolate } from './geo';
import { deathProbability, HOME_LEG_HAZARD_FACTOR, pickCause, sampleDeathFraction } from './hazard';
import { hashString, streamFor } from './rng';
import { durationMs, effectiveSpeedKmh } from './speed';
import type { FlightPlan, HomeLegInput, PlanInput, RouteConditions } from './types';

/**
 * Plan a flight. **Server-side only.**
 *
 * Every dice roll happens here, once, at release: whether the bird survives,
 * when and where it falls, and why. The result is split in two — a `pub` half
 * safe to hand the client immediately, and a `secret` half that must not reach
 * anyone until the moment it happens.
 *
 * This is what makes hour 19 of a 22-hour flight exactly right: the client is
 * a pure renderer of a decision the server already made, so there is nothing
 * to drift, re-roll on reconnect, or disagree about.
 *
 * Pure: no clock, no randomness beyond the seeded streams, no I/O.
 */
export function planFlight(input: PlanInput): FlightPlan {
  return planLeg(input, 1);
}

/**
 * Plan the flight home after a delivery. **Server-side only**, like
 * `planFlight`: it draws the home leg's fate.
 *
 * The bird departs `restMs` after it arrived, flies the outbound great circle
 * in reverse — the same distance, so it can never be shorter or skipped — and
 * faces half the per-kilometre hazard, from the home leg's own seed (salted,
 * so it never repeats the outbound leg's rolls even when the seeds are equal).
 * `isFirstEverFlight` must be the outbound leg's own flag: the plan does not
 * record it, so the caller (the flight row) is the source of truth. A bird
 * that died on the way out has no flight home: `null`.
 */
export function planHomeLeg(input: HomeLegInput): FlightPlan | null {
  const { outbound, restMs = HOME_REST_MS } = input;
  if (!Number.isFinite(restMs) || restMs < 0) {
    throw new RangeError(`restMs must be a finite, non-negative number of ms, got ${restMs}`);
  }
  if (outbound.secret.outcome !== 'delivered') return null;

  const leg: PlanInput = {
    origin: outbound.pub.destination,
    destination: outbound.pub.origin,
    departsAtMs: outbound.pub.arrivesAtMs + restMs,
    // Salted, so a caller that reuses the outbound seed still gets a fresh
    // roll: the outbound survival draw already cleared a higher bar, and
    // reusing it would make every such home leg survive.
    seed: (input.seed ^ hashString('home')) >>> 0,
    isFirstEverFlight: input.isFirstEverFlight === true,
    ...(input.conditions === undefined ? {} : { conditions: input.conditions }),
  };
  return planLeg(leg, HOME_LEG_HAZARD_FACTOR);
}

function planLeg(input: PlanInput, hazardFactor: number): FlightPlan {
  const conditions: RouteConditions = { ...DEFAULT_CONDITIONS, ...input.conditions };

  const distanceKm = haversineKm(input.origin, input.destination);
  const speedKmh = effectiveSpeedKmh({
    windComponentKmh: conditions.windComponentKmh,
    stormIntensity: conditions.stormIntensity,
    distanceKm,
  });

  const totalMs = durationMs(distanceKm, speedKmh);
  const arrivesAtMs = input.departsAtMs + totalMs;

  const pub = {
    origin: input.origin,
    destination: input.destination,
    departsAtMs: input.departsAtMs,
    arrivesAtMs,
    distanceKm,
    initialBearingDeg: bearingDeg(input.origin, input.destination),
    effectiveSpeedKmh: speedKmh,
    simVersion: SIM_VERSION,
  };

  const pDeath = deathProbability({
    distanceKm,
    stormIntensity: conditions.stormIntensity,
    predatorPressure: conditions.predatorPressure,
    isFirstEverFlight: input.isFirstEverFlight === true,
    hazardFactor,
  });

  const survives = streamFor(input.seed, 'survival')() >= pDeath;

  if (survives) {
    return {
      pub,
      secret: {
        outcome: 'delivered',
        deathAtMs: null,
        deathFraction: null,
        deathPoint: null,
        cause: null,
        resolveAtMs: arrivesAtMs,
      },
    };
  }

  const fraction = sampleDeathFraction(streamFor(input.seed, 'death'));
  const deathAtMs = input.departsAtMs + totalMs * fraction;
  const deathPoint = interpolate(input.origin, input.destination, fraction);

  // The engine carries no coastline data (it must stay dependency-free), so
  // "over water" is left to the caller to refine. Land causes are the default.
  const cause = pickCause(streamFor(input.seed, 'cause'), deathPoint, false);

  return {
    pub,
    secret: {
      outcome: 'died',
      deathAtMs,
      deathFraction: fraction,
      deathPoint,
      cause,
      resolveAtMs: deathAtMs,
    },
  };
}
