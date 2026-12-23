import { act, fireEvent, render, screen } from '@testing-library/react';

import type { City } from '../../data/cities';
import { IN_FICTION_WORDS } from '../copy/in-fiction-words';
import { deferred } from './__fixtures__/deferred';
import { LoftPicker, type LoftPickerDeps } from './LoftPicker';

const SPRINGFIELD_IL: City = {
  id: 'us-springfield-il',
  name: 'Springfield',
  admin1: 'IL',
  countryCode: 'US',
  lat: 39.7817,
  lon: -89.6501,
  population: 114230,
};
const SPRINGFIELD_MA: City = {
  id: 'us-springfield-ma',
  name: 'Springfield',
  admin1: 'MA',
  countryCode: 'US',
  lat: 42.1015,
  lon: -72.5898,
  population: 155929,
};
const FIXTURE_CITIES: City[] = [SPRINGFIELD_IL, SPRINGFIELD_MA];

/** The picker, searched for both Springfields. Each save settles when told to. */
function pick() {
  const saves = { [SPRINGFIELD_IL.id]: deferred<void>(), [SPRINGFIELD_MA.id]: deferred<void>() };
  const saveLoft = jest.fn((city: City) => saves[city.id]!.promise);
  render(<LoftPicker deps={{ saveLoft }} cities={FIXTURE_CITIES} />);
  fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Springfield' } });

  const settle = (id: string, error?: Error) =>
    act(async () => {
      if (error) saves[id]!.reject(error);
      else saves[id]!.resolve();
    });
  return { saveLoft, settle };
}

const tap = (label: string) => fireEvent.click(screen.getByText(label));

describe('LoftPicker', () => {
  it('[M1-03] renders the plain-English title, privacy note and search field — no in-fiction language', () => {
    const deps: LoftPickerDeps = { saveLoft: () => Promise.resolve() };
    render(<LoftPicker deps={deps} cities={FIXTURE_CITIES} />);

    expect(screen.getByText('Set your home location')).toBeTruthy();
    expect(
      screen.getByText(
        'Only the city you select is stored, never your exact location. You can set this to any city, not necessarily where you live.',
      ),
    ).toBeTruthy();
    expect(screen.getByPlaceholderText('Search for a city')).toBeTruthy();

    const rendered = document.body.textContent?.toLowerCase() ?? '';
    for (const word of IN_FICTION_WORDS) {
      expect(rendered).not.toContain(word);
    }
  });

  it('[M1-03] searching "Los Ang" surfaces Los Angeles within the first three results', () => {
    const deps: LoftPickerDeps = { saveLoft: () => Promise.resolve() };
    // The real bundled dataset (the default `cities` prop) — this is the
    // acceptance criterion proven end-to-end through the screen, not just
    // through the pure searchCities() unit tests.
    render(<LoftPicker deps={deps} />);

    fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Los Ang' } });

    expect(screen.getByText('Los Angeles, CA')).toBeTruthy();
  });

  it('[M1-03] selecting a city saves its centroid, not the search query', async () => {
    const saveLoft = jest.fn((_city: City) => Promise.resolve());
    render(<LoftPicker deps={{ saveLoft }} cities={FIXTURE_CITIES} />);

    fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Springfield' } });
    fireEvent.click(screen.getByText('Springfield, MA'));
    await screen.findByText('Springfield, MA ✓');

    // The centroid (SPRINGFIELD_MA's real lat/lon), not a string built from
    // whatever the user typed.
    expect(saveLoft).toHaveBeenCalledWith(SPRINGFIELD_MA);
    expect(typeof saveLoft.mock.calls[0]![0]).toBe('object');
  });

  it('[M1-03] a save failure shows the same copy a real offline failure would', async () => {
    const { promise, reject } = deferred<void>();
    const saveLoft = jest.fn(() => promise);
    render(<LoftPicker deps={{ saveLoft }} cities={FIXTURE_CITIES} />);

    fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Springfield' } });
    fireEvent.click(screen.getByText('Springfield, IL'));

    await act(async () => {
      reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
      await promise.catch(() => undefined);
    });

    expect(screen.getByText('The loft cannot be reached.')).toBeTruthy();
  });

  it('[M1-03] tapping a new city after a failed save clears the error banner immediately, not after the retry resolves', async () => {
    const { promise, reject } = deferred<void>();
    const firstSave = jest.fn(() => promise);
    const retry = deferred<void>();
    const saveLoft = jest.fn().mockImplementationOnce(firstSave).mockImplementationOnce(() => retry.promise);
    render(<LoftPicker deps={{ saveLoft }} cities={FIXTURE_CITIES} />);

    fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Springfield' } });
    fireEvent.click(screen.getByText('Springfield, IL'));
    await act(async () => {
      reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
      await promise.catch(() => undefined);
    });
    expect(screen.getByText('The loft cannot be reached.')).toBeTruthy();

    fireEvent.click(screen.getByText('Springfield, MA'));

    // The banner from the first, failed attempt must be gone the instant a
    // new city is tapped — not still showing while the retry's own save is
    // still pending.
    expect(screen.queryByText('The loft cannot be reached.')).toBeNull();
  });

  it('[M1-03] a slow first save resolving after a faster second one does not overwrite the newer selection', async () => {
    const { saveLoft, settle } = pick();

    tap('Springfield, IL');
    tap('Springfield, MA');
    // A fast answer to the second is no use while the first is on its way: it has
    // not been asked for yet (M0-38), so neither is ticked.
    await settle(SPRINGFIELD_IL.id);
    expect(screen.queryByText(/✓/)).toBeNull();
    await settle(SPRINGFIELD_MA.id);

    expect(screen.getByText('Springfield, MA ✓')).toBeTruthy();
    expect(screen.getByText('Springfield, IL')).toBeTruthy();
    expect(saveLoft).toHaveBeenCalledTimes(2);
  });

  it('[M0-38] a second city tapped during a save is saved after it, never beside it', async () => {
    const { saveLoft, settle } = pick();

    tap('Springfield, IL');
    tap('Springfield, MA');
    expect(saveLoft.mock.calls).toEqual([[SPRINGFIELD_IL]]);

    await settle(SPRINGFIELD_IL.id);
    expect(saveLoft.mock.calls).toEqual([[SPRINGFIELD_IL], [SPRINGFIELD_MA]]);
  });

  it('[M0-38] of several cities tapped during a save, only the last is saved', async () => {
    const { saveLoft, settle } = pick();

    for (const label of ['Springfield, IL', 'Springfield, MA', 'Springfield, IL', 'Springfield, MA']) tap(label);
    await settle(SPRINGFIELD_IL.id);
    await settle(SPRINGFIELD_MA.id);

    expect(saveLoft.mock.calls).toEqual([[SPRINGFIELD_IL], [SPRINGFIELD_MA]]);
  });

  it('[M0-38] a save that did not go through does not stop the city waiting behind it, nor speak over it', async () => {
    const { settle } = pick();

    tap('Springfield, IL');
    tap('Springfield, MA');
    await settle(SPRINGFIELD_IL.id, new Error('offline'));
    expect(screen.queryByText('The loft cannot be reached.')).toBeNull();

    await settle(SPRINGFIELD_MA.id);
    expect(screen.getByText('Springfield, MA ✓')).toBeTruthy();
    // And the picker is free for the next one.
    tap('Springfield, IL');
    expect(screen.queryByText(/✓/)).toBeNull();
  });

  it('[M1-03] a query matching no city shows the plain "no matching cities" copy', () => {
    const deps: LoftPickerDeps = { saveLoft: () => Promise.resolve() };
    render(<LoftPicker deps={deps} cities={FIXTURE_CITIES} />);

    fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Xyzzyplugh' } });

    expect(screen.getByText('No matching cities.')).toBeTruthy();
  });

  it('[M1-03] the picker works with no network call and no location permission', async () => {
    const originalFetch = global.fetch;
    const fetchSpy = jest.fn() as unknown as typeof fetch;
    global.fetch = fetchSpy;
    try {
      const saveLoft = jest.fn(() => Promise.resolve());
      render(<LoftPicker deps={{ saveLoft }} cities={FIXTURE_CITIES} />);

      fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Springfield' } });
      fireEvent.click(screen.getAllByText(/Springfield,/)[0]!);
      await screen.findAllByText(/✓/);

      // Neither searching (local computation over the bundled dataset) nor
      // selecting (the injected deps.saveLoft, not a real network call) ever
      // touches the network — and nothing on this screen reads a location
      // permission API at all, so there is nothing to grant.
      expect(fetchSpy).not.toHaveBeenCalled();
      expect(saveLoft).toHaveBeenCalled();
    } finally {
      global.fetch = originalFetch;
    }
  });

  it('[M5-05] a city that could not be saved is announced, with what to do about it', async () => {
    render(<LoftPicker deps={{ saveLoft: () => Promise.reject(new Error('down')) }} cities={FIXTURE_CITIES} />);
    fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Springfield' } });
    fireEvent.click(screen.getByText('Springfield, IL'));
    const alert = await screen.findByRole('alert');
    expect(Array.from(alert.children).map((line) => line.textContent)).toEqual([
      'The loft cannot be reached.',
      'Check your connection and try again.',
    ]);
  });

  it('[M5-09] the city that was saved says so in words, and is the only one that does', async () => {
    render(<LoftPicker deps={{ saveLoft: () => Promise.resolve() }} cities={FIXTURE_CITIES} />);
    fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Springfield' } });
    // Named from the text itself until there is something to add to it.
    expect(screen.getAllByRole('button').map((row) => row.getAttribute('aria-label') ?? row.textContent)).toEqual([
      'Springfield, MA',
      'Springfield, IL',
    ]);

    fireEvent.click(screen.getByRole('button', { name: 'Springfield, IL' }));
    const saved = await screen.findByRole('button', { name: 'Springfield, IL, your home location' });
    // Seen as well as heard.
    expect(saved.textContent).toBe('Springfield, IL ✓');
    expect(screen.getByRole('button', { name: 'Springfield, MA' })).toBeTruthy();
  });
});
