import { fireEvent, render, screen } from '@testing-library/react';
import type { ConfigContext } from 'expo/config';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';

import { haversineKm } from '@pidge/flight-sim';

import Index from '../../app/index';
import appConfig from '../../app.config';
import { APP_NAME } from '../config/app-name';
import { IN_FICTION_WORDS } from '../ui/copy/in-fiction-words';

const mockRouter = { push: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));

const emptyContext: ConfigContext = {
  projectRoot: __dirname,
  staticConfigPath: null,
  packageJsonPath: null,
  config: {} as ConfigContext['config'],
};

describe('the app shell', () => {
  it('[M0-07] a component test renders the index route and finds the app name', () => {
    render(<Index />);
    expect(screen.getByText(APP_NAME)).toBeTruthy();
  });

  it('[M0-07] the shell renders the app name, the ways into the app, and nothing else', () => {
    // An extra element here quietly becomes a convention nobody chose. These were
    // chosen: the first by M5-02, `Open a loft` by M6-02, `The Atlas` by M6-06, `Block someone` by M6-07, `Your data` by M6-08, the rest by M6-01, because a page nothing leads to
    // is a page nobody has.
    const { container } = render(<Index />);
    expect(container.textContent).toBe(
      [
        APP_NAME,
        ...['See the birds in the air', 'Write to someone', 'Your letters', 'The loft', 'The Atlas', 'The Columbarium', 'Invite someone', 'Open a loft'],
        ...['Your account', 'Set your home location', 'Block someone', 'Your data', 'Delete your account'],
      ].join(''),
    );
  });

  it('[M6-01] every page of the app that needs no address of its own can be reached from the first screen', () => {
    render(<Index />);
    mockRouter.push.mockClear();
    for (const button of screen.getAllByRole('button')) fireEvent.click(button);
    const reached = mockRouter.push.mock.calls.map(([to]) => to as string).sort();

    const pages = readdirSync(join(__dirname, '..', '..', 'app'), { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.tsx') && !/^_|\[|^index/.test(file))
      .map((file) => `/${file.replace(/(\/index)?\.tsx$/, '')}`)
      // A demonstration, and a page that a correspondent leads to.
      .filter((page) => page !== '/flight-demo' && page !== '/compose')
      .sort();
    expect(pages.length).toBeGreaterThanOrEqual(8);
    expect(reached).toEqual(pages);
  });

  it('[M6-01] what is about the account is told apart, in plain English', () => {
    const { container } = render(<Index />);
    const [birds, account] = container.textContent!.split('Your account');
    expect(birds).not.toMatch(/location|account/i);
    expect(account).toBe('Set your home locationBlock someoneYour dataDelete your account');
    for (const word of IN_FICTION_WORDS) expect(account!.toLowerCase()).not.toContain(word.toLowerCase());
  });

  it('[M6-01] nothing on the first screen counts, marks or asks to be opened', () => {
    const { container } = render(<Index />);
    expect(container.textContent).not.toMatch(/\d|new|unread|!|●|•/i);
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('[M5-02] a bird released before the app was closed is one press away when it opens', () => {
    render(<Index />);
    fireEvent.click(screen.getByRole('button', { name: 'See the birds in the air' }));
    expect(mockRouter.push).toHaveBeenCalledWith('/in-flight');
  });

  it('[M0-07] importing @pidge/flight-sim from apps/mobile resolves and runs', () => {
    // The engine is the product and the app is only its renderer. If this
    // import stops resolving, every screen from M1 onward is blocked.
    const laToNyc = haversineKm(
      { lat: 34.0522, lon: -118.2437 },
      { lat: 40.7128, lon: -74.006 },
    );
    expect(laToNyc).toBeGreaterThan(3900);
    expect(laToNyc).toBeLessThan(3970);
  });

  it('[M0-07] the Expo config carries the same app name the shell renders', () => {
    expect(appConfig(emptyContext).name).toContain(APP_NAME);
  });
});
