import { act, render, screen, within } from '@testing-library/react';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactElement } from 'react';

import { APP_NAME } from '../config/app-name';
import { RELEASED_AT, WREN_TO_ANA } from '../data/__fixtures__/in-flight';
import { CITIES } from '../data/cities';
import { createFakeAtlasDeps } from '../data/atlas-deps';
import { createFakeColumbariumDeps } from '../data/columbarium-deps';
import { createFakeCorrespondentsDeps } from '../data/correspondents-deps';
import { ANA_AND_ELI } from '../data/__fixtures__/correspondents';
import { createFakeInFlightDeps } from '../data/in-flight-deps';
import { createFakeInviteDeps } from '../data/invite-deps';
import { createFakeLettersDeps } from '../data/letters-deps';
import { createFakeLoftDeps } from '../data/loft-deps';
import { createFakeResolutionDeps } from '../data/resolution-deps';
import { ArrivalScreen } from './screens/ArrivalScreen';
import { BlockingScreen } from './screens/BlockingScreen';
import { AtlasScreen } from './screens/AtlasScreen';
import { ColumbariumScreen } from './screens/ColumbariumScreen';
import { ComposeScreen } from './screens/ComposeScreen';
import { CorrespondentsScreen } from './screens/CorrespondentsScreen';
import { DeleteAccountScreen } from './screens/DeleteAccountScreen';
import { FlightScreen } from './screens/FlightScreen';
import { InFlightScreen } from './screens/InFlightScreen';
import { InviteScreen } from './screens/InviteScreen';
import { LettersScreen } from './screens/LettersScreen';
import { LoftPicker } from './screens/LoftPicker';
import { LoftScreen } from './screens/LoftScreen';
import { OpenLoftScreen } from './screens/OpenLoftScreen';
import { PrivacyScreen } from './screens/PrivacyScreen';
import { ReleasedScreen } from './screens/ReleasedScreen';

const nothing = () => undefined;
const now = () => RELEASED_AT;
const utc = () => 0;

const FLIGHT = {
  origin: { lat: 34.05, lon: -118.24 },
  destination: { lat: 40.71, lon: -74.01 },
  departsAtMs: RELEASED_AT,
  arrivesAtMs: RELEASED_AT + 79_380_000,
  distanceKm: 3936,
  initialBearingDeg: 66,
  effectiveSpeedKmh: 178.3,
  simVersion: 1,
};
const ROUTE = {
  flight: FLIGHT,
  originName: 'Los Angeles, CA',
  destinationName: 'New York, NY',
  viewport: { width: 393, height: 400 },
};

const SCREENS: Record<string, { readonly element: ReactElement; readonly title: string }> = {
  compose: {
    element: (
      <ComposeScreen
        deps={{ release: () => new Promise(nothing) }}
        recipientName="Ana"
        distanceKm={3936}
        onReleased={nothing}
      />
    ),
    title: 'To Ana',
  },
  correspondents: {
    element: (
      <CorrespondentsScreen
        deps={createFakeCorrespondentsDeps(ANA_AND_ELI)}
        onChoose={nothing}
        onSetHome={nothing}
        onInvite={nothing}
      />
    ),
    title: 'Write to someone',
  },
  released: {
    element: (
      <ReleasedScreen
        recipientName="Ana"
        result={{ flightId: 'flight-wren', departsAtMs: RELEASED_AT, arrivesAtMs: RELEASED_AT + 1 }}
        offsetMinutesAt={utc}
        onSeeInFlight={nothing}
      />
    ),
    title: 'To Ana',
  },
  'loft picker': { element: <LoftPicker deps={{ saveLoft: () => Promise.resolve() }} />, title: 'Set your home location' },
  letters: {
    element: <LettersScreen deps={createFakeLettersDeps([])} offsetMinutesAt={utc} onOpen={nothing} />,
    title: 'Your letters',
  },
  'delete account': {
    element: <DeleteAccountScreen deps={{ deleteAccount: () => Promise.resolve() }} />,
    title: 'Delete your account',
  },
  blocking: {
    element: (
      <BlockingScreen
        deps={{
          read: () => Promise.resolve({ correspondents: [], blocked: [] }),
          block: () => Promise.resolve(),
          unblock: () => Promise.resolve(),
        }}
      />
    ),
    title: 'Block someone',
  },
  privacy: { element: <PrivacyScreen />, title: 'Your data' },
  'open a loft': {
    element: <OpenLoftScreen deps={{ openLoft: () => Promise.resolve('opened') }} onOpened={nothing} />,
    title: 'Open a loft',
  },
  loft: { element: <LoftScreen deps={createFakeLoftDeps([])} now={now} offsetMinutesAt={utc} />, title: 'The loft' },
  atlas: { element: <AtlasScreen deps={createFakeAtlasDeps([])} cities={CITIES} offsetMinutesAt={utc} />, title: 'The Atlas' },
  columbarium: { element: <ColumbariumScreen deps={createFakeColumbariumDeps([])} cities={CITIES} />, title: 'The Columbarium' },
  'in the air': {
    element: <InFlightScreen deps={createFakeInFlightDeps([WREN_TO_ANA])} cities={CITIES} now={now} onOpen={nothing} />,
    title: 'In the air',
  },
  invite: {
    element: <InviteScreen deps={createFakeInviteDeps({})} scheme="pidge" onJoined={nothing} />,
    title: 'Invite someone',
  },
  flight: { element: <FlightScreen {...ROUTE} now={now} />, title: APP_NAME },
  arrival: {
    element: (
      <ArrivalScreen
        {...ROUTE}
        flightId="flight-1"
        senderName="Ana"
        now={() => FLIGHT.arrivesAtMs}
        deps={createFakeResolutionDeps({
          resolveAtMs: FLIGHT.arrivesAtMs,
          result: { outcome: 'delivered', body: 'See you soon.', place: null, time: null },
          now: () => FLIGHT.arrivesAtMs,
        })}
      />
    ),
    title: 'Ana',
  },
};

describe('what a screen reader is told a screen and its fields are', () => {
  it.each(Object.entries(SCREENS))('[M0-36] %s has exactly one heading, and it is the title', async (_, shown) => {
    render(shown.element);
    await act(async () => undefined);
    const headings = screen.getAllByRole('heading');
    expect(headings).toHaveLength(1);
    expect(headings[0]!.textContent).toContain(shown.title);
  });

  it('[M0-36] only ScreenTitle draws a title, on the screens there are and the ones to come', () => {
    const mobile = join(__dirname, '..', '..');
    const own = ['app', 'src']
      .flatMap((dir) => readdirSync(join(mobile, dir), { recursive: true, encoding: 'utf8' }).map((f) => join(dir, f)))
      .filter((file) => file.endsWith('.tsx') && !file.includes('.test.') && !file.includes('_dev'))
      .filter((file) => /<Text[^>]*[sS]tyles\.title\b/.test(readFileSync(join(mobile, file), 'utf8')));
    expect(own).toEqual([join('src', 'ui', 'ScreenTitle.tsx')]);
  });

  it('[M0-36] every text field has a name that does not depend on its placeholder', () => {
    for (const name of ['compose', 'loft picker', 'invite']) {
      const { container, unmount } = render(SCREENS[name]!.element);
      const fields = within(container).getAllByRole('textbox');
      expect(fields).toHaveLength(1);
      expect(fields[0]!.getAttribute('aria-label')).toBeTruthy();
      unmount();
    }
  });
});
