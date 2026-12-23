import { render, screen } from '@testing-library/react';
import { Dimensions } from 'react-native';

import type { AtlasRow } from '../../data/atlas';
import { createFakeAtlasDeps } from '../../data/atlas-deps';
import { CITIES } from '../../data/cities';
import { AtlasScreen } from './AtlasScreen';

const utc = () => 0;

const LA_TO_NY: AtlasRow = {
  origin_lat: 34.05,
  origin_lon: -118.24,
  dest_lat: 40.71,
  dest_lon: -74.01,
  origin_label: 'Los Angeles',
  dest_label: 'New York',
  times_flown: 3,
  last_flown_at: '2026-12-23T10:00:00.123456+00:00',
};
/** Over the seam at 180°, with no name of its own at either end. */
const TOKYO_TO_LA: AtlasRow = {
  ...LA_TO_NY,
  origin_lat: 35.68,
  origin_lon: 139.69,
  dest_lat: 34.05,
  dest_lon: -118.24,
  origin_label: null,
  dest_label: null,
  times_flown: 1,
  last_flown_at: '2026-11-02T10:00:00+00:00',
};
const ACROSS_TOWN: AtlasRow = { ...LA_TO_NY, dest_lat: 34.05, dest_lon: -118.24, dest_label: 'Los Angeles', times_flown: 1 };

function show(rows: readonly AtlasRow[] | Error) {
  return render(<AtlasScreen deps={createFakeAtlasDeps(rows)} cities={CITIES} offsetMinutesAt={utc} />);
}

/** Every point drawn for a route, off the page itself. */
function pointsOf(route: Element): { x: number; y: number }[] {
  return Array.from(route.querySelectorAll('polyline')).flatMap((line) =>
    line.getAttribute('points')!.split(' ').map((pair) => {
      const [x, y] = pair.split(',').map(Number);
      return { x: x!, y: y! };
    }),
  );
}

describe('AtlasScreen', () => {
  beforeEach(() => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 390, height: 844, scale: 1, fontScale: 1 });
  });
  afterEach(() => jest.restoreAllMocks());

  it('[M6-06] every route is drawn on one chart, whole, the one over the seam as well', async () => {
    const { container } = show([LA_TO_NY, TOKYO_TO_LA]);
    const routes = await screen.findAllByTestId('atlas-route');
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(routes).toHaveLength(2);

    const svg = container.querySelector('svg')!;
    const [width, height] = [Number(svg.getAttribute('width')), Number(svg.getAttribute('height'))];
    expect(width).toBeGreaterThan(300);
    for (const route of routes) {
      const points = pointsOf(route);
      expect(points.length).toBeGreaterThan(10);
      for (const { x, y } of points) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThanOrEqual(height);
      }
    }
    // Both meet in Los Angeles: where one starts, the other ends.
    const [toNewYork, fromTokyo] = routes.map(pointsOf);
    expect(fromTokyo!.at(-1)!.x).toBeCloseTo(toNewYork![0]!.x, 1);
    expect(fromTokyo!.at(-1)!.y).toBeCloseTo(toNewYork![0]!.y, 1);
  });

  it('[M6-06] the routes are also there in words, in the order the database gives them', async () => {
    const { container } = show([LA_TO_NY, TOKYO_TO_LA]);
    await screen.findByText('Los Angeles to New York. Flown 3 times, last on December 23, 2026.');
    expect(screen.getByText('Tokyo to Los Angeles. Flown once, on November 2, 2026.')).toBeTruthy();
    expect(container.textContent).toMatch(/Los Angeles to New York.*Tokyo to Los Angeles/);
  });

  it('[M6-06] the chart is one image to a screen reader, and says where the words are', async () => {
    show([LA_TO_NY]);
    const image = await screen.findByRole('img');
    expect(image.getAttribute('aria-label')).toBe(
      'A chart of every route your birds have flown. The same routes follow in words.',
    );
  });

  it('[M6-06] a flight across one town is a mark on the chart, and not a fault in it', async () => {
    show([ACROSS_TOWN]);
    const route = await screen.findByTestId('atlas-route');
    const svg = route.closest('svg')!;
    const mark = route.querySelector('rect')!;
    const middle = Number(mark.getAttribute('x')) + Number(mark.getAttribute('width')) / 2;
    expect(middle).toBeCloseTo(Number(svg.getAttribute('width')) / 2, 5);
    expect(screen.getByText('Los Angeles to Los Angeles. Flown once, on December 23, 2026.')).toBeTruthy();
  });

  it('[M6-06] an Atlas with no routes says so in the voice of §5, and draws nothing', async () => {
    const { container } = show([]);
    await screen.findByText('No route has been flown.');
    expect(container.querySelector('svg')).toBeNull();
  });

  it('[M6-06] a loft that cannot be reached is never read as an empty Atlas', async () => {
    show(new Error('down'));
    expect((await screen.findByRole('alert')).textContent).toBe('The loft cannot be reached.');
    expect(screen.queryByText('No route has been flown.')).toBeNull();
  });
});
