import { readFileSync } from 'fs';
import { join } from 'path';

import { act, fireEvent, render, screen } from '@testing-library/react';

import { realComposeDeps } from '../../data/compose-deps';
import { ReleaseFailure } from '../../data/release-failure';
import { contrastRatio, toHex } from '../theme/__fixtures__/contrast';
import { COLORS } from '../theme/tokens';
import { ComposeScreen, type ComposeDeps, type ComposeReleaseResult } from './ComposeScreen';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

const RESULT: ComposeReleaseResult = {
  flightId: 'flight-1',
  departsAtMs: 1_699_920_000_000,
  arrivesAtMs: 1_700_000_000_000,
};
const NOTE_PLACEHOLDER = 'Write your note.';

describe('ComposeScreen', () => {
  it('[M1-07] typing a 281st character is impossible', () => {
    const deps: ComposeDeps = { release: () => Promise.resolve(RESULT) };
    render(<ComposeScreen deps={deps} recipientName="Ana" distanceKm={3936} onReleased={() => undefined} />);

    const input = screen.getByPlaceholderText(NOTE_PLACEHOLDER) as HTMLTextAreaElement;
    fireEvent.change(input, { target: { value: 'a'.repeat(281) } });

    expect(input.value).toHaveLength(280);
    expect(screen.getByText('0')).toBeTruthy();
  });

  it('[M0-31] the counter on the compose screen counts an emoji as one, up to 280 of them', () => {
    const deps: ComposeDeps = { release: () => Promise.resolve(RESULT) };
    render(<ComposeScreen deps={deps} recipientName="Ana" distanceKm={3936} onReleased={() => undefined} />);
    const input = screen.getByPlaceholderText(NOTE_PLACEHOLDER) as HTMLTextAreaElement;

    fireEvent.change(input, { target: { value: 'a🐦' } });
    expect(screen.getByText('278')).toBeTruthy();

    fireEvent.change(input, { target: { value: '🐦'.repeat(281) } });
    expect(input.value).toBe('🐦'.repeat(280));
    expect(screen.getByText('0')).toBeTruthy();
    // The browser and both phones count this one in UTF-16 units.
    expect(input.hasAttribute('maxlength')).toBe(false);
  });

  it('[M1-07] a double-tap on release calls the edge function exactly once', () => {
    const release = jest.fn<Promise<ComposeReleaseResult>, [string]>(() => new Promise(() => undefined));
    render(<ComposeScreen deps={{ release }} recipientName="Ana" distanceKm={3936} onReleased={() => undefined} />);

    fireEvent.change(screen.getByPlaceholderText(NOTE_PLACEHOLDER), { target: { value: 'Over Nebraska.' } });
    // Opens the pre-release confirmation — the edge function is not called yet.
    fireEvent.click(screen.getByText('Release'));
    expect(release).not.toHaveBeenCalled();

    // The confirmation's own release button — tapped twice, as fast as a
    // real double-tap would land.
    const confirmRelease = screen.getByText('Release');
    fireEvent.click(confirmRelease);
    fireEvent.click(confirmRelease);

    expect(release).toHaveBeenCalledTimes(1);
    expect(release).toHaveBeenCalledWith('Over Nebraska.');
  });

  it('[M1-07] a network failure preserves the note text and shows the in-fiction copy', async () => {
    const { promise, reject } = deferred<ComposeReleaseResult>();
    const release = jest.fn(() => promise);
    render(<ComposeScreen deps={{ release }} recipientName="Ana" distanceKm={3936} onReleased={() => undefined} />);

    fireEvent.change(screen.getByPlaceholderText(NOTE_PLACEHOLDER), { target: { value: 'Over Nebraska.' } });
    fireEvent.click(screen.getByText('Release'));
    fireEvent.click(screen.getByText('Release'));

    await act(async () => {
      reject(new Error('offline'));
      await promise.catch(() => undefined);
    });

    expect(screen.getByText('The loft cannot be reached.')).toBeTruthy();
    expect((screen.getByPlaceholderText(NOTE_PLACEHOLDER) as HTMLTextAreaElement).value).toBe('Over Nebraska.');
  });

  it('[M1-07] a successful release waits out the ~1.2s ceremony before handing back the result', async () => {
    jest.useFakeTimers();
    try {
      const release = jest.fn(() => Promise.resolve(RESULT));
      const onReleased = jest.fn();
      render(<ComposeScreen deps={{ release }} recipientName="Ana" distanceKm={3936} onReleased={onReleased} />);

      fireEvent.change(screen.getByPlaceholderText(NOTE_PLACEHOLDER), { target: { value: 'Over Nebraska.' } });
      fireEvent.click(screen.getByText('Release'));
      fireEvent.click(screen.getByText('Release'));

      expect(onReleased).not.toHaveBeenCalled();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(1199);
      });
      expect(onReleased).not.toHaveBeenCalled();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(1);
      });
      expect(onReleased).toHaveBeenCalledWith(RESULT);
    } finally {
      jest.useRealTimers();
    }
  });

  it('[M1-07] the pre-release confirmation states the previewed due time', () => {
    const deps: ComposeDeps = { release: () => Promise.resolve(RESULT) };
    // 3936 km is the LA-NYC distance the rest of this codebase's own fixtures
    // use (FlightCard, flight-demo). This preview runs the real
    // `effectiveSpeedKmh`/`durationMs` physics — including the long-haul
    // fatigue term — rather than FlightCard's own hand-picked fixture speed,
    // so it lands just over a day rather than FlightCard's ~22h.
    render(<ComposeScreen deps={deps} recipientName="Ana" distanceKm={3936} onReleased={() => undefined} />);

    fireEvent.change(screen.getByPlaceholderText(NOTE_PLACEHOLDER), { target: { value: 'Over Nebraska.' } });
    fireEvent.click(screen.getByText('Release'));

    expect(screen.getByText(/This bird cannot be called back once released\./)).toBeTruthy();
    // "1d away" until M5-07: it reads as a bird already on its way.
    expect(screen.getByText(/^Due in about 1 day\. /)).toBeTruthy();
  });

  it('[M1-07] "keep writing" returns to the note with nothing released', () => {
    const release = jest.fn(() => Promise.resolve(RESULT));
    render(<ComposeScreen deps={{ release }} recipientName="Ana" distanceKm={3936} onReleased={() => undefined} />);

    fireEvent.change(screen.getByPlaceholderText(NOTE_PLACEHOLDER), { target: { value: 'Over Nebraska.' } });
    fireEvent.click(screen.getByText('Release'));
    fireEvent.click(screen.getByText('Keep writing'));

    expect(release).not.toHaveBeenCalled();
    expect((screen.getByPlaceholderText(NOTE_PLACEHOLDER) as HTMLTextAreaElement).value).toBe('Over Nebraska.');
  });

  it('[M1-07] defines no recall, cancel, unsend or edit handler anywhere in the compose flow', () => {
    const files = [
      join(__dirname, 'ComposeScreen.tsx'),
      join(__dirname, '..', '..', '..', 'app', 'compose.tsx'),
      join(__dirname, '..', '..', 'data', 'compose-deps.ts'),
    ];
    // Substring match, deliberately without word boundaries: a `\b`-bounded
    // pattern only catches a handler literally named e.g. `cancel`, not a
    // realistic compound name like `handleCancel` or `editNote` — exactly
    // the shape a recall/cancel/unsend/edit affordance would actually take
    // if one were added here despite PRODUCT.md §8's "no undo".
    const forbidden = /recall|cancel|unsend|edit/i;

    for (const file of files) {
      const source = readFileSync(file, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      const declaredNames = [...source.matchAll(/\b(?:function|const|let)\s+([A-Za-z0-9_]+)/g)].map((m) => m[1]!);

      for (const name of declaredNames) {
        expect(forbidden.test(name)).toBe(false);
      }
    }
  });
});

describe('ComposeScreen, when a release does not go through', () => {
  /** Writes a note, releases it, and hands back what is announced. */
  async function releaseAgainst(deps: ComposeDeps): Promise<string> {
    render(<ComposeScreen deps={deps} recipientName="Ana" distanceKm={3936} onReleased={() => undefined} />);
    fireEvent.change(screen.getByPlaceholderText(NOTE_PLACEHOLDER), { target: { value: 'Over Nebraska.' } });
    fireEvent.click(screen.getByText('Release'));
    fireEvent.click(screen.getByText('Release'));
    const alert = await screen.findByRole('alert');
    // Whatever happened, the note is still there.
    expect((screen.getByPlaceholderText(NOTE_PLACEHOLDER) as HTMLTextAreaElement).value).toBe('Over Nebraska.');
    return Array.from(alert.children).map((line) => line.textContent).join(' ');
  }

  const rejecting = (error: unknown): ComposeDeps => ({ release: () => Promise.reject(error) });

  it('[M5-05] a loft never reached says the note is safe, the bird is home and what to do', async () => {
    expect(await releaseAgainst(rejecting(new ReleaseFailure('notReached', 'no route')))).toBe(
      'The loft cannot be reached. Your note is safe. The bird has not left. Try again.',
    );
  });

  it('[M5-05] a release the loft refused does not blame the connection', async () => {
    expect(await releaseAgainst(rejecting(new ReleaseFailure('refused', '422')))).toBe(
      'The loft did not release the bird. Your note is safe. Try again later.',
    );
  });

  it('[M5-05] an answer that never came does not claim the bird is still home', async () => {
    // The request went out and nothing came back: the flight may exist, and
    // releasing again could put a second bird in the air with the same note.
    const announced = await releaseAgainst(rejecting(new Error('socket closed')));
    expect(announced).toBe('The loft cannot be reached. Your note is safe. The bird may already have left.');
    expect(announced).not.toMatch(/has not left|try again/i);
  });

  it('[M5-05] until a client is wired in, compose says the bird has not left, because it cannot have', async () => {
    expect(await releaseAgainst(realComposeDeps)).toContain('The bird has not left.');
  });
});

describe('ComposeScreen, deciding to release', () => {
  const NOTE = 'Over Nebraska.';
  const noteField = () => screen.getByPlaceholderText(NOTE_PLACEHOLDER) as HTMLTextAreaElement;
  const button = (name: string) => screen.getByRole('button', { name });
  const escape = () => fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

  function openConfirmation(release: ComposeDeps['release'] = () => new Promise(() => undefined)) {
    const spy = jest.fn(release);
    render(<ComposeScreen deps={{ release: spy }} recipientName="Ana" distanceKm={3936} onReleased={() => undefined} />);
    fireEvent.change(noteField(), { target: { value: NOTE } });
    fireEvent.click(button('Release'));
    return spy;
  }

  it('[M5-06] keeping on writing is the button that stands out, and comes first', () => {
    openConfirmation();
    const keep = button('Keep writing');
    const release = button('Release');
    expect(keep.compareDocumentPosition(release) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    const labelColor = (control: HTMLElement) => toHex(getComputedStyle(control.firstElementChild!).color);
    const fill = toHex(getComputedStyle(keep).backgroundColor);
    expect(contrastRatio(fill, COLORS.paper)).toBeGreaterThanOrEqual(3);
    expect(contrastRatio(labelColor(keep), fill)).toBeGreaterThanOrEqual(4.5);
    // Release has no fill of its own, and is set in the irreversible colour.
    expect(getComputedStyle(release).backgroundColor).toMatch(/^(transparent|rgba\(0, 0, 0, 0(\.0+)?\))$/);
    expect(labelColor(release)).toBe(COLORS.alarm);
    expect(toHex(getComputedStyle(release).borderTopColor)).toBe(COLORS.alarm);
  });

  it('[M5-06] opening the confirmation moves the focus to what it says', () => {
    openConfirmation();
    expect(document.activeElement!.textContent).toMatch(/This bird cannot be called back once released\.$/);
    // Next in order after it is the way out, not the release.
    expect(
      document.activeElement!.compareDocumentPosition(button('Keep writing')) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('[M5-06] Escape goes back to the note, with nothing released and the focus in the field', () => {
    const release = openConfirmation();
    escape();
    expect(screen.queryByRole('button', { name: 'Keep writing' })).toBeNull();
    expect(release).not.toHaveBeenCalled();
    expect(noteField().value).toBe(NOTE);
    expect(document.activeElement).toBe(noteField());
  });

  it('[M5-06] "keep writing" puts the focus back in the note', () => {
    openConfirmation();
    fireEvent.click(button('Keep writing'));
    expect(document.activeElement).toBe(noteField());
  });

  it('[M5-06] Escape does nothing to a bird already on its way out', () => {
    const release = openConfirmation();
    fireEvent.click(button('Release'));
    expect(document.activeElement!.textContent).toBe('Releasing.');
    escape();
    expect(screen.getByText('Releasing.')).toBeTruthy();
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('[M5-06] a release that does not go through leaves the focus in the note, not nowhere', async () => {
    openConfirmation(() => Promise.reject(new Error('down')));
    fireEvent.click(button('Release'));
    await screen.findByRole('alert');
    expect(document.activeElement).toBe(noteField());
  });

  it('[M5-06] opening compose does not take the focus by itself', () => {
    render(
      <ComposeScreen
        deps={{ release: () => new Promise(() => undefined) }}
        recipientName="Ana"
        distanceKm={3936}
        onReleased={() => undefined}
      />,
    );
    expect(document.activeElement).toBe(document.body);
  });

  it('[M5-07] before the release nothing says the bird is on its way', () => {
    openConfirmation();
    expect(document.body.textContent).toContain('Due in about 1 day.');
    expect(document.body.textContent).not.toMatch(/away|\dd|\dh/);
  });
});
