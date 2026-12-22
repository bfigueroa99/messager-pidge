import type { City } from './cities';
import { toColumbariumEntry, type ColumbariumRow } from './columbarium';

const ALTOONA: City = { id: 'altoona', name: 'Altoona', admin1: 'Pennsylvania', countryCode: 'US', lat: 40.5187, lon: -78.3947, population: 43_000 };
const SINGAPORE: City = { id: 'sg', name: 'Singapore', admin1: null, countryCode: 'SG', lat: 1.29, lon: 103.85, population: 5_600_000 };

const WREN: ColumbariumRow = {
  pigeon_id: 'p1',
  name: 'Wren',
  acquired_at: '2024-03-02T10:00:00Z',
  died_at: '2026-06-01T12:00:00Z',
  distance_flown_km: 14_667.4,
  death_flight_id: 'f1',
  origin_lat: 40.5187,
  origin_lon: -78.3947,
  dest_lat: 40.7128,
  dest_lon: -74.006,
  origin_label: null,
  dest_label: null,
  departs_at: '2026-06-01T12:00:00Z',
  arrives_at: '2026-06-02T10:00:00Z',
};

describe('a Columbarium entry', () => {
  it('[M2-04] each lost bird reads as name, years, lifetime distance and where it fell', () => {
    expect(toColumbariumEntry(WREN, [SINGAPORE, ALTOONA], 'imperial')).toEqual({
      id: 'p1',
      birdName: 'Wren',
      years: '2024–2026',
      distance: '9,114 mi',
      place: 'Altoona, Pennsylvania',
    });
  });

  it('[M2-04] a bird acquired and lost in the same year shows one year, and metric when asked', () => {
    const entry = toColumbariumEntry({ ...WREN, acquired_at: '2026-01-05T00:00:00Z' }, [ALTOONA], 'metric');
    expect(entry.years).toBe('2026');
    expect(entry.distance).toBe('14,667 km');
  });

  it('[M2-04] a bird with no fatal flight on record has no place, and a place without a region names its country', () => {
    const none = toColumbariumEntry({ ...WREN, death_flight_id: null, origin_lat: null, origin_lon: null, dest_lat: null, dest_lon: null, departs_at: null, arrives_at: null }, [ALTOONA], 'imperial');
    expect(none.place).toBeNull();
    const sg = toColumbariumEntry({ ...WREN, origin_lat: 1.3, origin_lon: 103.8, dest_lat: 1.35, dest_lon: 103.9 }, [SINGAPORE, ALTOONA], 'imperial');
    expect(sg.place).toBe('Singapore, SG');
  });

  it('[M2-04] Postgres timestamps with microseconds read correctly, and an unreadable one never prints NaN', () => {
    const pg = toColumbariumEntry(
      { ...WREN, acquired_at: '2024-03-02 10:00:00.123456+00', died_at: '2026-06-01T12:00:00.654321+00:00', departs_at: '2026-06-01T12:00:00.000001+00:00', arrives_at: '2026-06-02T10:00:00.999999+00:00' },
      [ALTOONA],
      'imperial',
    );
    expect(pg.place).toBe('Altoona, Pennsylvania');
    const bad = toColumbariumEntry({ ...WREN, acquired_at: 'not a date', departs_at: 'nor this' }, [ALTOONA], 'imperial');
    expect(bad.years).toBe('2026');
    expect(bad.place).toBeNull();
  });
});
