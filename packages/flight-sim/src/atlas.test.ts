import { atlasViewport, computeAtlasFit, projectAtlas, type AtlasRoute } from './atlas';
import { arcSegments } from './geo';
import { computeFit, projectPointWithFit, unwrapLongitudes } from './project';
import { mulberry32 } from './rng';
import { LAX, LONDON, NYC, SYDNEY, TOKYO } from './__fixtures__/cities';

const VIEWPORT = { width: 400, height: 800 };
const PADDING_RATIO = 0.1;
const HONOLULU = { lat: 21.3069, lon: -157.8583 };
const AUCKLAND = { lat: -36.8485, lon: 174.7633 };
const FIJI = { lat: -18.1416, lon: 178.4419 };

function inside(routes: readonly AtlasRoute[]): boolean {
  return projectAtlas(routes, VIEWPORT, PADDING_RATIO).every((route) =>
    route.every((segment) =>
      segment.every((p) => p.x >= -1e-9 && p.x <= VIEWPORT.width + 1e-9 && p.y >= -1e-9 && p.y <= VIEWPORT.height + 1e-9),
    ),
  );
}

function randomRoutes(seed: number, n: number): AtlasRoute[] {
  const r = mulberry32(seed);
  const point = () => ({ lat: r() * 140 - 70, lon: r() * 360 - 180 });
  return Array.from({ length: n }, () => ({ origin: point(), destination: point() }));
}

describe('the Atlas', () => {
  it('[M2-05] every point of every route lands inside the viewport', () => {
    expect(inside([{ origin: LAX, destination: NYC }, { origin: LONDON, destination: SYDNEY }, { origin: TOKYO, destination: LAX }])).toBe(true);
    for (let seed = 0; seed < 200; seed++) {
      expect(inside(randomRoutes(seed, 1 + (seed % 7)))).toBe(true);
    }
  });

  it('[M2-05] keeps each route as its own segments, never joined across the seam', () => {
    const projected = projectAtlas([{ origin: TOKYO, destination: LAX }, { origin: LAX, destination: NYC }], VIEWPORT, PADDING_RATIO);
    expect(projected).toHaveLength(2);
    expect(projected[0]).toHaveLength(arcSegments(TOKYO, LAX).length);
    expect(projected[0]!.length).toBeGreaterThan(1);
    // Two pieces of one route that meet at the seam meet on screen, too.
    const [west, east] = projected[0]!;
    expect(Math.abs(west![west!.length - 1]!.x - east![0]!.x)).toBeLessThan(1);
  });

  it('[M2-05] a set that crosses the antimeridian is framed across it, not around the world', () => {
    // Routes that start on both sides of the seam: LA westward to Tokyo
    // unwraps to longitudes below −180, Auckland to Fiji stays near +175.
    const pacific: AtlasRoute[] = [
      { origin: LAX, destination: TOKYO },
      { origin: AUCKLAND, destination: FIJI },
      { origin: HONOLULU, destination: AUCKLAND },
    ];
    const fit = computeAtlasFit(pacific, VIEWPORT, PADDING_RATIO);
    // Tokyo (139.7°E) to LA (118.2°W) the short way is ~102° of longitude.
    expect(fit.maxLon - fit.minLon).toBeLessThan(120);
    // Fiji (178.4°E) and Auckland sit beside Honolulu (157.9°W) on the chart,
    // not at its far edge.
    expect(inside(pacific)).toBe(true);
  });

  it('[M2-05] a set that does not cross keeps its plain longitudes', () => {
    const fit = computeAtlasFit([{ origin: LAX, destination: NYC }, { origin: NYC, destination: LONDON }], VIEWPORT, PADDING_RATIO);
    expect(fit.minLon).toBeCloseTo(LAX.lon, 6);
    expect(fit.maxLon).toBeCloseTo(LONDON.lon, 6);
  });

  it('[M2-05] adding a route never moves an existing route off the chart', () => {
    for (let seed = 0; seed < 200; seed++) {
      const routes = randomRoutes(1000 + seed, 6);
      for (let n = 1; n <= routes.length; n++) {
        expect(inside(routes.slice(0, n))).toBe(true);
      }
    }
  });

  it('[M2-05] an empty Atlas projects to nothing, and refuses to invent a fit', () => {
    expect(projectAtlas([], VIEWPORT, PADDING_RATIO)).toEqual([]);
    expect(() => computeAtlasFit([], VIEWPORT, PADDING_RATIO)).toThrow();
  });

  it('[M2-05] frames every set in the narrowest window of longitude that covers it', () => {
    // Brute force: every whole-degree left edge, each route moved to the
    // first copy of itself at or right of the edge. The Atlas must never be
    // wider than the best of those (plus a degree of grid slack).
    for (let seed = 0; seed < 150; seed++) {
      const routes = randomRoutes(5000 + seed, 2 + (seed % 5));
      const spans = routes.map((route) => {
        const lons = unwrapLongitudes(arcSegments(route.origin, route.destination)).flat();
        return { start: Math.min(...lons), end: Math.max(...lons) };
      });
      let brute = Number.POSITIVE_INFINITY;
      for (let edge = -180; edge < 180; edge++) {
        const right = Math.max(...spans.map(({ start, end }) => end + ((((start - edge) % 360) + 360) % 360) - (start - edge)));
        brute = Math.min(brute, right - edge);
      }
      const fit = computeAtlasFit(routes, VIEWPORT, PADDING_RATIO);
      expect(fit.maxLon - fit.minLon).toBeLessThanOrEqual(brute + 1e-9);
      expect(fit.maxLon - fit.minLon).toBeGreaterThanOrEqual(brute - 1 - 1e-9);
    }
  });

  it('[M2-05] an Atlas wider than the world refuses to place a single point ambiguously', () => {
    // Four 100° legs a quarter-turn apart along the equator: no window
    // narrower than 370° covers them, so a longitude has two places on the
    // chart. projectPointWithFit must say so rather than pick one.
    const around: AtlasRoute[] = [0, 90, 180, 270].map((start) => ({
      origin: { lat: 0, lon: start > 180 ? start - 360 : start },
      destination: { lat: 0, lon: start + 100 > 180 ? start + 100 - 360 : start + 100 },
    }));
    const wide = computeAtlasFit(around, VIEWPORT, PADDING_RATIO);
    expect(wide.maxLon - wide.minLon).toBeGreaterThan(360);
    expect(() => projectPointWithFit({ lat: 0, lon: 45 }, wide)).toThrow(RangeError);
    // A single route's fit is always narrower, and still places points.
    const one = computeFit(arcSegments(TOKYO, LAX), VIEWPORT, PADDING_RATIO);
    expect(() => projectPointWithFit(TOKYO, one)).not.toThrow();
  });

  it('[M6-06] a flight within one town is drawn in the middle, and not in a corner', () => {
    for (const segment of projectAtlas([{ origin: LAX, destination: LAX }], VIEWPORT, PADDING_RATIO)[0]!) {
      for (const point of segment) {
        expect(point.x).toBeCloseTo(VIEWPORT.width / 2, 6);
        expect(point.y).toBeCloseTo(VIEWPORT.height / 2, 6);
      }
    }
  });

  it('[M6-06] the chart leaves half the window to the words, and is never taller than it is wide', () => {
    expect(atlasViewport({ width: 390, height: 844 }, 16)).toEqual({ width: 358, height: 358 });
    expect(atlasViewport({ width: 844, height: 390 }, 16)).toEqual({ width: 812, height: 195 });
    expect(atlasViewport({ width: 0, height: 0 }, 16)).toEqual({ width: 1, height: 1 });
  });
});
