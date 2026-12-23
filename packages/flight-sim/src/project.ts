import { haversineKm } from './geo';
import { clamp } from './speed';
import type { LatLng } from './types';

/** Pixel dimensions of the surface the route is drawn into. */
export interface Viewport {
  readonly width: number;
  readonly height: number;
}

/** The least height a chart is ever given. Below this there is no route left
 * to read, and at zero `computeFit` would have nothing to fit into. */
const MIN_CHART_HEIGHT_PX = 48;

/**
 * What is left of `window` for the chart once `reservedHeight` — everything
 * that has to stay on screen under it — has been set aside (M5-01). The chart
 * is the part that gives way: it can be drawn at any size, and the time left
 * cannot be read if it is off the screen.
 */
export function chartViewport(window: Viewport, reservedHeight: number): Viewport {
  return { width: window.width, height: Math.max(window.height - reservedHeight, MIN_CHART_HEIGHT_PX) };
}

/** `[M6-04]` The chart keeps this much of a tall window before the feed under it
 * is given more than its latest line. */
const CHART_HEIGHT_BEFORE_FEED_PX = 240;

/**
 * `[M6-04]` `chartViewport`, with a feed under the card as well: how tall each of
 * the two is. The feed always has room for its latest line, and for the rest of
 * them once the chart has its own share; what does not fit scrolls.
 */
export function chartAndFeed(
  window: Viewport,
  reservedHeight: number,
  feed: { readonly least: number; readonly most: number },
): { readonly viewport: Viewport; readonly feedHeight: number } {
  const spare = window.height - reservedHeight - CHART_HEIGHT_BEFORE_FEED_PX;
  const feedHeight = Math.max(feed.least, Math.min(feed.most, spare));
  return { viewport: chartViewport(window, reservedHeight + feedHeight), feedHeight };
}

/** A point in screen space. Origin top-left; y increases downward. */
export interface ProjectedPoint {
  readonly x: number;
  readonly y: number;
}

/** Degenerate spans (a near-zero-distance hop) would otherwise divide by zero. */
const MIN_SPAN_DEG = 1e-6;

/**
 * Reconstructs a continuous longitude across a set of antimeridian-split
 * segments, so the true geographic bounding box can be measured even though
 * consecutive segments jump from +180 to -180 at the seam. `splitAtAntimeridian`
 * guarantees no such jump exists *within* a segment — only between one
 * segment's last point and the next segment's first point, which is exactly
 * where this looks for one.
 */
export function unwrapLongitudes(segments: readonly (readonly LatLng[])[]): number[][] {
  const unwrapped: number[][] = [];
  let offsetDeg = 0;
  let prevLon: number | undefined;
  for (const segment of segments) {
    const lons: number[] = [];
    for (const point of segment) {
      if (prevLon !== undefined && Math.abs(point.lon - prevLon) > 180) {
        offsetDeg += point.lon - prevLon > 0 ? -360 : 360;
      }
      lons.push(point.lon + offsetDeg);
      prevLon = point.lon;
    }
    unwrapped.push(lons);
  }
  return unwrapped;
}

/**
 * The scale/origin derivation `projectSegments` fits a route to, shared with
 * `projectPoint` and `maxZoomForMinVisibleKm` so a marker's position and the
 * pinch-zoom ceiling can never drift from the route's own fit — every
 * consumer calls `computeFit` once and works from the same result. Exported
 * so a caller re-deriving several of these per render (`FlightScreen`, for
 * instance) can compute the fit itself exactly once and pass it to the
 * `*WithFit` variants below, instead of paying for `computeFit`'s O(route
 * points) work three times over for identical inputs.
 */
export interface Fit {
  readonly scale: number;
  readonly originX: number;
  readonly originY: number;
  readonly minLon: number;
  readonly maxLon: number;
  readonly minLat: number;
  readonly maxLat: number;
  readonly unwrappedLons: readonly (readonly number[])[];
}

export function computeFit(
  segments: readonly (readonly LatLng[])[],
  viewport: Viewport,
  paddingRatio: number,
): Fit {
  if (segments.length === 0) {
    throw new Error('computeFit: segments must be non-empty — nothing to fit a scale/origin to');
  }
  return fitUnwrapped(segments, unwrapLongitudes(segments), viewport, paddingRatio);
}

/**
 * `computeFit`'s arithmetic over longitudes a caller has already unwrapped —
 * one per point, aligned with `segments`. `computeFit` unwraps one route's
 * seam crossings; the Atlas (M2-05) also chooses where each whole route sits
 * relative to the others, then hands the result here, so both charts share
 * one scale/origin formula.
 */
export function fitUnwrapped(
  segments: readonly (readonly LatLng[])[],
  unwrappedLons: readonly (readonly number[])[],
  viewport: Viewport,
  paddingRatio: number,
): Fit {
  const allLats = segments.flatMap((segment) => segment.map((point) => point.lat));
  const allLons = unwrappedLons.flat();

  const minLat = Math.min(...allLats);
  const maxLat = Math.max(...allLats);
  const minLon = Math.min(...allLons);
  const maxLon = Math.max(...allLons);

  const spanLat = Math.max(maxLat - minLat, MIN_SPAN_DEG);
  const spanLon = Math.max(maxLon - minLon, MIN_SPAN_DEG);

  // Clamp rather than trust the caller — matches `interpolate`'s own clamp of
  // `f` in geo.ts. An out-of-range ratio (>= 0.5 leaves nothing to draw into,
  // negative reserves no margin at all) would otherwise flip or collapse the
  // whole route instead of merely under- or over-padding it.
  const clampedPaddingRatio = clamp(paddingRatio, 0, 0.49);
  const drawableWidth = viewport.width * (1 - 2 * clampedPaddingRatio);
  const drawableHeight = viewport.height * (1 - 2 * clampedPaddingRatio);
  // A single shared scale for both axes — an independent x/y scale would
  // distort the route's true curvature instead of merely fitting it.
  const scale = Math.min(drawableWidth / spanLon, drawableHeight / spanLat);

  // By the span there is, not the least one allowed above: a hop within one town
  // is a point, and belongs in the middle and not in a corner (M6-06).
  const originX = (viewport.width - (maxLon - minLon) * scale) / 2;
  const originY = (viewport.height - (maxLat - minLat) * scale) / 2;

  return { scale, originX, originY, minLon, maxLon, minLat, maxLat, unwrappedLons };
}

/**
 * Brings `lon` (a raw geographic longitude in [-180, 180)) into the same
 * unwrapped coordinate space `computeFit` reconstructed for the route's
 * segments, so a point that lies on the route can be located inside
 * `[fit.minLon, fit.maxLon]` even when that range extends past ±180 at an
 * antimeridian crossing. Tries the raw value and both neighbouring 360°
 * wraps and keeps whichever lands closest to the fit's own centre — exactly
 * one candidate can, since the route this point sits on is the same route
 * that produced the fit.
 */
function unwrapLonToFit(lon: number, fit: Pick<Fit, 'minLon' | 'maxLon'>): number {
  const center = (fit.minLon + fit.maxLon) / 2;
  let best = lon;
  let bestDistance = Math.abs(lon - center);
  for (const candidate of [lon - 360, lon + 360]) {
    const distance = Math.abs(candidate - center);
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

/** The one formula both `projectSegments`/`projectPoint` and their `*WithFit`
 * variants place a geographic point at inside an already-computed `fit` —
 * factored out so there is exactly one place that formula is written. */
function toScreenPoint(fit: Fit, lon: number, lat: number): ProjectedPoint {
  return {
    x: fit.originX + (lon - fit.minLon) * fit.scale,
    y: fit.originY + (fit.maxLat - lat) * fit.scale,
  };
}

/**
 * `projectSegments`'s own work, given a `Fit` the caller already computed
 * (via `computeFit`) instead of deriving one from `segments`/`viewport`/
 * `paddingRatio` again. Use this directly when projecting more than one
 * thing (segments, a marker point, a zoom ceiling) against the same route in
 * the same render — see `Fit`'s own docstring.
 */
export function projectSegmentsWithFit(segments: readonly (readonly LatLng[])[], fit: Fit): ProjectedPoint[][] {
  return segments.map((segment, segmentIndex) =>
    segment.map((point, pointIndex) => toScreenPoint(fit, fit.unwrappedLons[segmentIndex]![pointIndex]!, point.lat)),
  );
}

/**
 * Projects `arcSegments()`'s antimeridian-split output into screen space,
 * fit to `viewport` with `paddingRatio` of margin reserved on every side
 * regardless of route length — a 5 mi hop and a 10,000 mi crossing both get
 * the same visual margin. Segments are never merged: each input segment
 * produces its own output array, so a split route never produces a point
 * connecting across the seam.
 */
export function projectSegments(
  segments: readonly (readonly LatLng[])[],
  viewport: Viewport,
  paddingRatio: number,
): ProjectedPoint[][] {
  if (segments.length === 0) return [];

  return projectSegmentsWithFit(segments, computeFit(segments, viewport, paddingRatio));
}

/**
 * `projectPoint`'s own work, given a `Fit` the caller already computed —
 * see `projectSegmentsWithFit`'s docstring for why this variant exists.
 */
export function projectPointWithFit(point: LatLng, fit: Fit): ProjectedPoint {
  // A fit 360° wide or wider (an Atlas of routes all round the world, M2-05)
  // shows some longitudes twice; picking one copy would put a marker in the
  // wrong place without a word. Fail loudly instead.
  if (fit.maxLon - fit.minLon >= 360) {
    throw new RangeError('projectPointWithFit: the fit spans 360° or more, so a single point has no one place on it');
  }
  return toScreenPoint(fit, unwrapLonToFit(point.lon, fit), point.lat);
}

/**
 * Projects a single point — `flightStateAt`'s own real geo-space `position`,
 * never a screen-space length fraction — through the identical fit
 * `projectSegments` computes for `segments`, so the bird's marker and the
 * drawn route always agree on scale and origin. `segments` must be the same
 * `arcSegments()` output the route itself is drawn from; passing a different
 * route's segments would fit the point to the wrong scale.
 *
 * Throws on an empty `segments` array rather than silently returning an
 * infinite point (`Math.min`/`Math.max` over nothing) — a wrong marker
 * position that fails loudly is safer than one that fails invisibly,
 * matching this codebase's own precedent (`snap_profile_location` raising
 * rather than nulling a coordinate it cannot resolve).
 */
export function projectPoint(
  point: LatLng,
  segments: readonly (readonly LatLng[])[],
  viewport: Viewport,
  paddingRatio: number,
): ProjectedPoint {
  if (segments.length === 0) {
    throw new Error('projectPoint: segments must be non-empty — nothing to fit the point against');
  }

  return projectPointWithFit(point, computeFit(segments, viewport, paddingRatio));
}

/**
 * `M1-12`'s own fit-to-bounds view — the resting zoom before any pinch
 * gesture, and the floor `maxZoomForMinVisibleKm` never returns less than.
 * Exported so `FlightMap`'s own "never zoom below this" constant is one
 * shared fact rather than two independently-declared `1` literals.
 */
export const REST_ZOOM = 1;

/**
 * `maxZoomForMinVisibleKm`'s own work, given a `Fit` the caller already
 * computed — see `projectSegmentsWithFit`'s docstring for why this variant
 * exists. Unlike the wrapper below, this never needs an empty-`segments`
 * guard: a `Fit` cannot exist without having been computed from a non-empty
 * route in the first place.
 */
export function maxZoomForMinVisibleKmWithFit(fit: Fit, viewport: Viewport, minVisibleKm: number): number {
  const centerLat = (fit.minLat + fit.maxLat) / 2;
  const centerLon = (fit.minLon + fit.maxLon) / 2;
  const lonWindowDeg = viewport.width / fit.scale;
  const latWindowDeg = viewport.height / fit.scale;

  const widthKm = haversineKm(
    { lat: centerLat, lon: centerLon - lonWindowDeg / 2 },
    { lat: centerLat, lon: centerLon + lonWindowDeg / 2 },
  );
  const heightKm = haversineKm(
    { lat: centerLat - latWindowDeg / 2, lon: centerLon },
    { lat: centerLat + latWindowDeg / 2, lon: centerLon },
  );

  return clamp(Math.min(widthKm, heightKm) / minVisibleKm, REST_ZOOM, Infinity);
}

/**
 * The greatest zoom factor `FlightMap` may apply while the user pinches in
 * before the geographic span visible across the *whole* viewport (not just
 * the route's own bounding box — the padding margin is still on-screen too)
 * would shrink under `minVisibleKm`. Computed from the identical fit
 * `projectSegments`/`projectPoint` share, so it always agrees with what is
 * actually drawn. `PRODUCT.md` §9's "we never store a precise location"
 * promise would otherwise be underminable at the UI layer alone: pinching a
 * route down to street-level detail makes the loft's city-centroid snap feel
 * broken even though the stored coordinate itself is still coarse.
 *
 * A single shared pixel-per-degree `scale` maps both axes (see `computeFit`),
 * so the viewport's unzoomed window in degrees is `viewport.{width,height} /
 * fit.scale` on each axis; zooming by `Z` shrinks both windows by the same
 * `1/Z`. The window nearer the pole (in km) is the one that binds first, so
 * this measures both axes at the fit's own center latitude and returns
 * whichever is smaller.
 *
 * Never returns less than `REST_ZOOM`: this only bounds zooming *in* past
 * it, and never forces a route that is already short of `minVisibleKm` at
 * rest to zoom out further.
 */
export function maxZoomForMinVisibleKm(
  segments: readonly (readonly LatLng[])[],
  viewport: Viewport,
  paddingRatio: number,
  minVisibleKm: number,
): number {
  if (segments.length === 0) return Infinity;

  return maxZoomForMinVisibleKmWithFit(computeFit(segments, viewport, paddingRatio), viewport, minVisibleKm);
}

/** `projectSegments()`'s output, partitioned at a point along the route. */
export interface ProgressSplitSegments {
  /** The portion of each segment already flown, up to the split point. */
  readonly flown: readonly (readonly ProjectedPoint[])[];
  /** The portion of each segment not yet flown, from the split point on. */
  readonly remaining: readonly (readonly ProjectedPoint[])[];
}

/** `segments`, passed through unchanged as the flown side; empty on the remaining side. */
function allFlown(segments: readonly (readonly ProjectedPoint[])[]): ProgressSplitSegments {
  return { flown: segments, remaining: segments.map(() => []) };
}

/** `segments`, passed through unchanged as the remaining side; empty on the flown side. */
function allRemaining(segments: readonly (readonly ProjectedPoint[])[]): ProgressSplitSegments {
  return { flown: segments.map(() => []), remaining: segments };
}

/**
 * Euclidean distance between two screen-space points. Exported so any other
 * screen-space geometry — `FlightMap`'s pinch-gesture distance between two
 * touches, for instance — reuses this instead of a second, independently
 * written `Math.hypot` call; a component computing this itself would be the
 * kind of math `CLAUDE.md`'s layering rule reserves for this package.
 */
export function screenDistance(a: ProjectedPoint, b: ProjectedPoint): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** The midpoint between two screen-space points. */
export function screenMidpoint(a: ProjectedPoint, b: ProjectedPoint): ProjectedPoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * The radius to draw a shape at so it keeps a constant `baseRadius` on-screen
 * size inside a group scaled by `zoom` (`FlightMap`'s bird marker, drawn
 * inside a `<G transform="...scale(zoom)...">`) — the inverse of the group's
 * own scale, so the group's multiplication cancels back out to `baseRadius`.
 * Exported so this stays pure, tested geometry rather than a division
 * `FlightMap` performs inline, per `CLAUDE.md`'s layering rule (the same
 * reasoning `screenDistance`/`screenMidpoint` were extracted for).
 */
export function unscaledRadius(baseRadius: number, zoom: number): number {
  return baseRadius / zoom;
}

function segmentLength(segment: readonly ProjectedPoint[]): number {
  let length = 0;
  for (let i = 1; i < segment.length; i++) length += screenDistance(segment[i - 1]!, segment[i]!);
  return length;
}

/**
 * Splits a segment's points at `targetLength` (screen-space distance along
 * this segment alone), inserting one linearly-interpolated point shared by
 * both halves so the flown and remaining polylines meet exactly at the split
 * — never overlapping, never leaving a gap.
 */
function splitSegment(
  segment: readonly ProjectedPoint[],
  targetLength: number,
): { flown: ProjectedPoint[]; remaining: ProjectedPoint[] } {
  if (segment.length === 0) return { flown: [], remaining: [] };

  const flown: ProjectedPoint[] = [segment[0]!];
  let cumulative = 0;
  for (let i = 1; i < segment.length; i++) {
    const prev = segment[i - 1]!;
    const curr = segment[i]!;
    const stepLength = screenDistance(prev, curr);
    if (cumulative + stepLength >= targetLength) {
      const t = stepLength === 0 ? 0 : (targetLength - cumulative) / stepLength;
      const splitPoint: ProjectedPoint = { x: prev.x + (curr.x - prev.x) * t, y: prev.y + (curr.y - prev.y) * t };
      flown.push(splitPoint);
      return { flown, remaining: [splitPoint, ...segment.slice(i)] };
    }
    flown.push(curr);
    cumulative += stepLength;
  }
  // `targetLength` should never exceed this segment's own length, by
  // splitAtProgress's own invariant — but that invariant compares a sum of
  // independently-accumulated segment lengths against `totalLength * progress`,
  // a different floating-point computation, so it is not bit-exact. Falling
  // back to "the whole segment is flown" here (rather than throwing) is the
  // same clamp-not-crash choice `projectSegments` already makes for an
  // out-of-range `paddingRatio`.
  return { flown: [...segment], remaining: [] };
}

/**
 * Partitions `projectSegments()`'s output into a flown prefix and a
 * remaining suffix at `progress` (a 0..1 fraction of the route's total
 * screen-space length, from `flightStateAt`'s own `progress` field — never
 * `Date.now()`). Segments are never merged or reordered: at most one input
 * segment straddles the split point and is itself split there; every other
 * segment is passed through whole to whichever side it falls on. This keeps
 * `M1-12`'s antimeridian guarantee intact — a split route still never draws a
 * point connecting across the seam, on either side of the flown/remaining
 * divide.
 */
export function splitAtProgress(
  segments: readonly (readonly ProjectedPoint[])[],
  progress: number,
): ProgressSplitSegments {
  const clamped = clamp(progress, 0, 1);

  if (clamped >= 1) return allFlown(segments);
  if (clamped <= 0) return allRemaining(segments);

  const lengths = segments.map(segmentLength);
  const totalLength = lengths.reduce((sum, length) => sum + length, 0);
  if (totalLength <= 0) return allRemaining(segments);

  const targetLength = totalLength * clamped;
  const flown: (readonly ProjectedPoint[])[] = [];
  const remaining: (readonly ProjectedPoint[])[] = [];
  let consumed = 0;
  let splitAt = -1;

  segments.forEach((segment, i) => {
    if (splitAt >= 0) {
      flown.push([]);
      remaining.push(segment);
      return;
    }
    if (consumed + lengths[i]! <= targetLength) {
      flown.push(segment);
      remaining.push([]);
      consumed += lengths[i]!;
      return;
    }
    const split = splitSegment(segment, targetLength - consumed);
    flown.push(split.flown);
    remaining.push(split.remaining);
    splitAt = i;
  });

  return { flown, remaining };
}

/** The name of one end of a route, and where to write it: `dy` is pixels from
 * the end itself down to the text's baseline, so a chart that zooms can move
 * the point and leave the lettering its size. */
export interface EndLabel {
  readonly name: string;
  readonly point: ProjectedPoint;
  readonly dy: number;
  readonly anchor: 'start' | 'middle' | 'end';
}

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** Nothing here can measure a font. This is wide for a serif at any size, so
 * a name takes less room than it is given and never more. */
const LETTER_WIDTH_EM = 0.6;
/** How far a "g" hangs under the baseline a name is written on. */
const DESCENT_EM = 0.25;

function labelBox({ name, point, dy, anchor }: EndLabel, fontSize: number): Box {
  const width = name.length * fontSize * LETTER_WIDTH_EM;
  const before = anchor === 'start' ? 0 : anchor === 'end' ? width : width / 2;
  const left = point.x - before;
  const baseline = point.y + dy;
  return { left, right: left + width, top: baseline - fontSize, bottom: baseline + DESCENT_EM * fontSize };
}

/** The most of a short chart the names may push the route out of. */
const MAX_LABEL_PADDING_RATIO = 1 / 3;

/**
 * The margin to fit a route with, so that `endLabels` has room for a name
 * above or below either end (M5-08): `least`, or more on a chart so short that
 * `least` of it is not the height of a line of text.
 */
export function endLabelPaddingRatio(viewport: Viewport, fontSize: number, gap: number, least: number): number {
  const room = gap + fontSize * (1 + DESCENT_EM);
  // A point more, so a name never touches the end it stands beside.
  return clamp((room + 1) / viewport.height, least, MAX_LABEL_PADDING_RATIO);
}

/** Whether the straight line between two points of a route enters `box`: what
 * is left of it once each side has cut off the part beyond (Liang-Barsky).
 * Looking only at the points misses a steep route, drawn through few of them. */
function crosses(box: Box, from: ProjectedPoint, to: ProjectedPoint): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let enters = 0;
  let leaves = 1;
  for (const [towards, room] of [
    [-dx, from.x - box.left],
    [dx, box.right - from.x],
    [-dy, from.y - box.top],
    [dy, box.bottom - from.y],
  ] as const) {
    if (towards === 0) {
      if (room < 0) return false;
    } else if (towards < 0) {
      enters = Math.max(enters, room / towards);
    } else {
      leaves = Math.min(leaves, room / towards);
    }
  }
  return enters <= leaves;
}

function overlap(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

/**
 * Names the two ends of a drawn route, `projectSegments`'s own output, without
 * covering the line, each other or the edge of the chart (M5-08). A name goes
 * under its end unless the route runs through there, then over it; and it
 * reads inwards from an end near the side of the chart.
 */
export function endLabels(
  segments: readonly (readonly ProjectedPoint[])[],
  names: readonly [origin: string, destination: string],
  viewport: Viewport,
  fontSize: number,
  gap: number,
): readonly [origin: EndLabel, destination: EndLabel] {
  const route = segments.flat();
  const first = route[0];
  const last = route[route.length - 1];
  if (first === undefined || last === undefined) {
    throw new Error('endLabels: segments must be non-empty — there are no ends to name');
  }

  const place = (name: string, point: ProjectedPoint, under: boolean): EndLabel => {
    const lowest = viewport.height - DESCENT_EM * fontSize;
    const baseline = clamp(under ? point.y + gap + fontSize : point.y - gap, fontSize, lowest);
    const third = viewport.width / 3;
    return {
      name,
      point,
      dy: baseline - point.y,
      anchor: point.x < third ? 'start' : point.x > 2 * third ? 'end' : 'middle',
    };
  };
  const isClear = (label: EndLabel): boolean => {
    const box = labelBox(label, fontSize);
    return !segments.some((segment) =>
      segment.some((point, i) => crosses(box, segment[i - 1] ?? point, point)),
    );
  };

  const under = place(names[0], first, true);
  const origin = isClear(under) ? under : place(names[0], first, false);

  const taken = labelBox(origin, fontSize);
  const isFree = (label: EndLabel): boolean => !overlap(labelBox(label, fontSize), taken);
  const sides = [place(names[1], last, true), place(names[1], last, false)] as const;
  const destination =
    sides.find((label) => isClear(label) && isFree(label)) ?? sides.find(isFree) ?? sides[1];
  return [origin, destination];
}
