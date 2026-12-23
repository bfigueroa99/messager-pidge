import { nearestNote } from './in-flight';
import { nearestPlace } from './place';
import type { LatLng, PublicFlight, RouteConditions } from './types';

/** A place the feed may name: a point and how to say it. */
export interface DispatchPlace extends LatLng {
  readonly label: string;
}

/** One line of Passage: when it happened, and what it says. */
export interface Dispatch {
  /** Epoch ms. The client prints its own clock time ("07:55 — …"). */
  readonly atMs: number;
  readonly text: string;
}

/** The weather the bird was released into — never the hazard it implies. */
export type DispatchWeather = Partial<Pick<RouteConditions, 'windComponentKmh' | 'stormIntensity'>>;

export interface DispatchOptions {
  readonly weather?: DispatchWeather;
  /**
   * When the flight resolved, once the client knows it has (`landed_at` for
   * a delivered bird; for a lost one, the sender's own `pigeons.died_at` —
   * since M3-01 nothing a recipient reads holds it). A lost bird's feed ends there: no line at or after it, so
   * the sender never reads that a dead bird flew on. Before resolution the
   * client cannot know, and must not — that is INV-5.
   */
  readonly endedAtMs?: number;
  /** What a distance is given in, as the flight card gives its own. */
  readonly unit?: 'imperial' | 'metric';
}

/** Position reports per flight, evenly spaced in time between release and arrival. */
const REPORTS = 5;
/** The most lines one flight can have: its release, and each report. */
export const MAX_DISPATCHES = 1 + REPORTS;
/** Below this, in km/h along the course, the air reads as calm. */
const NOTABLE_WIND_KMH = 5;
/** At or above this storm intensity, the feed says so once. */
const NOTABLE_STORM = 0.5;

/**
 * `[M2-06]` Passage (PRODUCT.md §7): the dispatch feed that makes a 22-hour
 * wait readable. Pure: lines are a function of the **public** half of the
 * flight, the places the caller can name, and `nowMs`.
 *
 * Two promises are structural rather than careful:
 * - INV-5: the input is a `PublicFlight`, which carries no outcome, so no line
 *   can hint at the bird's fate — a doomed bird and a living one on the same
 *   route read the same, line for line.
 * - A line exists only once its moment has passed: anything timed after
 *   `nowMs` is dropped, no report is timed at or after arrival, and nothing at
 *   or after `endedAtMs` once the caller knows the flight has resolved.
 *
 * A report says where the bird was in the card's own words (`whereabouts`): "over"
 * a place only when it was, and otherwise how far off (M0-45).
 *
 * A report that would name the same place as the line before it is skipped:
 * a short hop reads "Released from …" and little else.
 *
 * The §5 voice: short declaratives, real places, no exclamation points, no
 * percentages or progress (§6). With no place to name, it says nothing.
 */
export function dispatches(
  flight: PublicFlight,
  places: readonly DispatchPlace[],
  nowMs: number,
  options: DispatchOptions = {},
): Dispatch[] {
  const weather = options.weather ?? {};
  const origin = nearestPlace(places, flight.origin);
  if (origin === null) return [];

  const lines: Dispatch[] = [{ atMs: flight.departsAtMs, text: `Released from ${origin.label}.` }];
  const span = flight.arrivesAtMs - flight.departsAtMs;
  const wind = weather.windComponentKmh ?? 0;
  const storm = weather.stormIntensity ?? 0;
  const stormReport = Math.ceil(REPORTS / 2);
  let lastPlace: DispatchPlace = origin;

  for (let k = 1; k <= REPORTS; k++) {
    const atMs = flight.departsAtMs + Math.floor((span * k) / (REPORTS + 1));
    if (atMs <= lines[lines.length - 1]!.atMs) continue;
    const report = nearestNote(flight, places, atMs, options.unit ?? 'imperial');
    if (report === null || report.place === lastPlace) continue;
    lastPlace = report.place;
    let text = `${report.note}.`;
    if (k === 1 && wind <= -NOTABLE_WIND_KMH) text += ' Holding against a headwind.';
    if (k === 1 && wind >= NOTABLE_WIND_KMH) text += ' Riding a tailwind.';
    if (k === stormReport && storm >= NOTABLE_STORM) text += ' Weather closing in.';
    lines.push({ atMs, text });
  }

  const endedAtMs = options.endedAtMs ?? Number.POSITIVE_INFINITY;
  return lines.filter((line) => line.atMs <= nowMs && line.atMs < endedAtMs);
}
