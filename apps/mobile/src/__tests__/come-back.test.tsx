import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { ExpoRoot, router } from 'expo-router';
import { AppState, type AppStateStatus } from 'react-native';

import CorrespondentsRoute from '../../app/correspondents';
import RootLayout from '../../app/_layout';
import { ANA_AND_ELI } from '../data/__fixtures__/correspondents';
import { ComeBackContext } from '../data/come-back';
import { realCorrespondentsDeps } from '../data/correspondents-deps';
import type { CorrespondentsAnswer } from '../data/correspondents';
import { useLoad } from '../data/use-load';

// The real router, but for a package of it that Jest cannot load and nothing here uses.
jest.mock('standard-navigation', () => ({}));
// The title of the document is `route-title.test.ts`'s.
jest.mock('expo-router/head', () => () => null);

/** The app's own stack, and the pages of it this goes through. */
const PAGES: Record<string, { readonly default: () => React.ReactElement | null }> = {
  './_layout.tsx': { default: RootLayout },
  './correspondents.tsx': { default: CorrespondentsRoute },
  './compose.tsx': { default: () => null },
  './loft-picker.tsx': { default: () => null },
};
const pages = Object.assign((id: string) => PAGES[id], {
  keys: () => Object.keys(PAGES),
  resolve: (id: string) => id,
  id: 'app',
});

const NO_HOME: CorrespondentsAnswer = { ...ANA_AND_ELI, own: { home_lat: null, home_lon: null } };

describe('a page that is come back to', () => {
  const settle = () => act(async () => undefined);
  let answer: CorrespondentsAnswer | Error;
  let read: jest.SpyInstance;
  let toApp: (state: AppStateStatus) => void;

  beforeEach(() => {
    // What the stack measures itself with; jsdom has no sizes to tell it of.
    globalThis.ResizeObserver = class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    };
    process.env['EXPO_ROUTER_IMPORT_MODE'] = 'sync';
    read = jest.spyOn(realCorrespondentsDeps, 'read').mockImplementation(() =>
      answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer),
    );
    const listeners = new Set<(state: AppStateStatus) => void>();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, listener) => {
      listeners.add(listener);
      return { remove: () => listeners.delete(listener) } as ReturnType<typeof AppState.addEventListener>;
    });
    toApp = (state) => listeners.forEach((listener) => listener(state));
  });
  afterEach(() => jest.restoreAllMocks());

  async function open() {
    const view = render(<ExpoRoot context={pages} location="/correspondents" />);
    await settle();
    // What it takes to open is the router's own affair: a second one in a file finds
    // the first one's pages, and draws twice.
    read.mockClear();
    return view;
  }
  const back = async () => {
    act(() => router.back());
    await settle();
  };

  it('[M0-46] a person who sets their home and comes back can write to somebody', async () => {
    answer = NO_HOME;
    await open();
    expect(screen.queryByRole('button', { name: /Ana/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Set your home location' }));
    await settle();
    answer = ANA_AND_ELI;
    expect(read).toHaveBeenCalledTimes(0);
    await back();
    expect(read).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Ana/ })).toBeTruthy();
  });

  it('[M0-46] while it asks again the page shows what it had, and keeps it if there is no answer', async () => {
    answer = ANA_AND_ELI;
    await open();
    fireEvent.click(screen.getByRole('button', { name: /Ana/ }));
    await settle();
    answer = new Error('down');
    act(() => router.back());
    expect(screen.getByRole('button', { name: /Ana/ })).toBeTruthy();
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Ana/ })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('[M0-46] a page that could not reach the loft shows what it holds once the app is opened again', async () => {
    answer = new Error('down');
    await open();
    expect(screen.getByRole('alert').textContent).toBe('The loft cannot be reached.');
    answer = ANA_AND_ELI;
    act(() => toApp('background'));
    await settle();
    expect(read).toHaveBeenCalledTimes(0);
    act(() => toApp('active'));
    await settle();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('button', { name: /Ana/ })).toBeTruthy();
  });

  it('[M0-46] a page under another one, or that has been left for good, does not ask', async () => {
    answer = NO_HOME;
    const view = await open();
    act(() => router.push('/loft-picker'));
    act(() => toApp('active'));
    await settle();
    expect(read).toHaveBeenCalledTimes(0);
    await back();
    expect(read).toHaveBeenCalledTimes(1);
    view.unmount();
    act(() => toApp('active'));
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe('what is asked twice', () => {
  /** A page whose return is this test's to say, and whose answers are too. */
  function open() {
    const answers: { readonly resolve: (value: string) => void; readonly reject: () => void }[] = [];
    let comeBack = () => undefined as void;
    const load = () => new Promise<string>((resolve, reject) => answers.push({ resolve, reject: () => reject(new Error('down')) }));
    const onComeBack = (ask: () => void) => {
      comeBack = ask;
      return () => undefined;
    };
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <ComeBackContext.Provider value={onComeBack}>{children}</ComeBackContext.Provider>
    );
    const { result, rerender } = renderHook(({ ask }) => useLoad(ask), { wrapper, initialProps: { ask: load } });
    return { result, rerender, answers, comeBack: () => act(() => comeBack()) };
  }
  const settle = (move: () => void) =>
    act(async () => {
      move();
    });

  it('[M0-46] an older answer never takes the place of a newer one', async () => {
    const { result, answers, comeBack } = open();
    comeBack();
    await settle(() => answers[1]!.resolve('new'));
    await settle(() => answers[0]!.resolve('old'));
    expect(result.current).toEqual({ state: 'ready', value: 'new' });
  });

  it('[M0-46] the answer to one question is never shown for another', async () => {
    const { result, rerender, answers } = open();
    await settle(() => answers[0]!.resolve('Ana'));
    rerender({ ask: () => Promise.reject(new Error('down')) });
    expect(result.current).toEqual({ state: 'loading' });
    await settle(() => undefined);
    expect(result.current).toEqual({ state: 'offline' });
  });
});
