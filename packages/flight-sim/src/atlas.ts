import { arcSegments } from './geo';
import { fitUnwrapped, projectSegmentsWithFit, unwrapLongitudes, type Fit, type ProjectedPoint, type Viewport } from './project';
import type { LatLng } from './types';

/** One route the Atlas draws: a flight's origin and destination. */
export interface AtlasRoute {
  readonly origin: LatLng;
  readonly destination: LatLng;
}

/**
 * `[M6-06]` The size to draw the Atlas at, in a window with `margin` on both sides:
 * as wide as there is, never taller than it is wide, and never more than half the
 * window, so that the routes in words begin where they can be seen.
 */
export function atlasViewport(window: Viewport, margin: number): Viewport {
  const width = Math.max(window.width - 2 * margin, 1);
  return { width, height: Math.max(Math.min(width, window.height / 2), 1) };
}

/** Longitude brought into [-180, 180). */
function wrap180(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

interface Placed {
  readonly segments: readonly (readonly LatLng[])[];
  readonly lons: number[][];
}

/**
 * Each route as its great-circle segments (`arcSegments`, never straightened
 * or shortened — §4 pillar 4), with longitudes unwrapped inside the route and
 * then the whole route shifted by a multiple of 360° so the set occupies the
 * narrowest window of longitude that covers all of it.
 *
 * The narrowest arc of a circle covering a set of arcs always starts where
 * one of them starts, so trying each route's start as the window's left edge
 * — and moving every other route into `[edge, edge + 360)` — finds it. Ties
 * keep the earliest route in the list, so the same list always frames the
 * same way; the same routes in another order may, on an exact tie, frame
 * differently (and exactly as narrowly).
 */
function placeRoutes(routes: readonly AtlasRoute[]): Placed[] {
  const pieces = routes.map((route) => {
    const segments = arcSegments(route.origin, route.destination);
    const lons = unwrapLongitudes(segments);
    const flat = lons.flat();
    return { segments, lons, start: Math.min(...flat), end: Math.max(...flat) };
  });

  let bestShifts: number[] = [];
  let bestSpan = Number.POSITIVE_INFINITY;
  for (const candidate of pieces) {
    const edge = wrap180(candidate.start);
    const shifts = pieces.map((piece) => edge + wrap180(piece.start - edge + 180) + 180 - piece.start);
    const span = Math.max(...pieces.map((piece, i) => piece.end + shifts[i]!)) - edge;
    if (span < bestSpan - 1e-9) {
      bestSpan = span;
      bestShifts = shifts;
    }
  }

  return pieces.map((piece, i) => ({
    segments: piece.segments,
    lons: piece.lons.map((segment) => segment.map((lon) => lon + bestShifts[i]!)),
  }));
}

/**
 * `[M2-05]` One fit for every route the Atlas draws (PRODUCT.md §7: "every
 * route your birds have ever flown, on one chart"). A set crossing the
 * antimeridian is framed across it, not around the world. Every point of every
 * route lies inside the viewport, so adding a route can rescale the chart but
 * never push an existing route off it. Throws on an empty set, like
 * `computeFit`: there is nothing to fit to.
 */
export function computeAtlasFit(routes: readonly AtlasRoute[], viewport: Viewport, paddingRatio: number): Fit {
  if (routes.length === 0) {
    throw new Error('computeAtlasFit: routes must be non-empty — nothing to fit a scale/origin to');
  }
  return fitPlaced(placeRoutes(routes), viewport, paddingRatio);
}

function fitPlaced(placed: readonly Placed[], viewport: Viewport, paddingRatio: number): Fit {
  return fitUnwrapped(
    placed.flatMap((p) => p.segments),
    placed.flatMap((p) => p.lons),
    viewport,
    paddingRatio,
  );
}

/**
 * `[M2-05]` Every route projected through the Atlas's one fit: one array per
 * route, one per segment within it — a route split at the seam stays split.
 * An empty Atlas projects to nothing.
 */
export function projectAtlas(
  routes: readonly AtlasRoute[],
  viewport: Viewport,
  paddingRatio: number,
): ProjectedPoint[][][] {
  if (routes.length === 0) return [];
  const placed = placeRoutes(routes);
  const fit = fitPlaced(placed, viewport, paddingRatio);
  return placed.map((p) => projectSegmentsWithFit(p.segments, { ...fit, unwrappedLons: p.lons }));
}
