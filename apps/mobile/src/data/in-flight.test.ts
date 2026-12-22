import { inFlight } from '@pidge/flight-sim';

import { RELEASED_AT, UNNAMED_TO_ELI, WREN_TO_ANA } from './__fixtures__/in-flight';
import { CITIES } from './cities';
import { toInFlightBird, toInFlightEntries } from './in-flight';

const HOUR = 3_600_000;

describe('the birds in the air, in words', () => {
  it('[M5-02] a row names its two ends after the lofts\' own cities', () => {
    const bird = toInFlightBird(WREN_TO_ANA, CITIES);
    expect(bird).toMatchObject({
      id: 'flight-wren',
      birdName: 'Wren',
      recipientName: 'Ana',
      originName: 'Los Angeles',
      destinationName: 'New York',
    });
    expect(bird.flight).toEqual({
      origin: { lat: 34.0522, lon: -118.2437 },
      destination: { lat: 40.7128, lon: -74.006 },
      departsAtMs: RELEASED_AT,
      arrivesAtMs: RELEASED_AT + 22 * HOUR,
      distanceKm: 3936,
      initialBearingDeg: 66,
      effectiveSpeedKmh: 178.3,
      simVersion: 1,
    });
  });

  it('[M5-02] each bird has the time it has left, the next to land first, and a landed one is not listed', () => {
    const birds = [WREN_TO_ANA, UNNAMED_TO_ELI].map((row) => toInFlightBird(row, CITIES));
    const entriesAt = (nowMs: number) => toInFlightEntries(inFlight(birds, { listedAtMs: RELEASED_AT, nowMs }), nowMs);
    expect(entriesAt(RELEASED_AT + HOUR)).toEqual([
      { id: 'flight-eli', birdName: null, recipientName: 'Eli', timeLeft: '15h away', timeLeftSpoken: '15 hours away' },
      { id: 'flight-wren', birdName: 'Wren', recipientName: 'Ana', timeLeft: '21h away', timeLeftSpoken: '21 hours away' },
    ]);
    expect(entriesAt(RELEASED_AT + 17 * HOUR).map((entry) => entry.id)).toEqual(['flight-wren']);
  });

  it('[M5-02] a correspondent whose name cannot be read is named by where the bird is going', () => {
    expect(toInFlightBird({ ...WREN_TO_ANA, recipient_name: null }, CITIES).recipientName).toBe('New York');
  });

  it('[M5-02] a time that is not a time is refused, never drawn', () => {
    expect(() => toInFlightBird({ ...WREN_TO_ANA, arrives_at: 'soon' }, CITIES)).toThrow(RangeError);
  });
});
