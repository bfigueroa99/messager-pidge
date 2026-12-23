import { act, fireEvent, render, screen } from '@testing-library/react';

import ComposeRoute from '../../app/compose';
import { ANA_AND_ELI } from '../data/__fixtures__/correspondents';
import { realComposeDeps } from '../data/compose-deps';
import { realCorrespondentsDeps } from '../data/correspondents-deps';

const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter, useLocalSearchParams: () => ({ to: 'user-ana' }) }));

describe('the compose route', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
    mockRouter.push.mockClear();
    mockRouter.replace.mockClear();
  });

  async function release() {
    jest.spyOn(realCorrespondentsDeps, 'read').mockResolvedValue(ANA_AND_ELI);
    render(<ComposeRoute />);
    await act(async () => undefined);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Over Nebraska.' } });
    fireEvent.click(screen.getByText('Release'));
    fireEvent.click(screen.getByText('Release'));
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1200);
    });
  }

  it('[M5-02] a release leads to its confirmation and then to the birds in the air, never to a demonstration', async () => {
    jest.useFakeTimers();
    const departsAtMs = Date.UTC(2026, 11, 22, 16, 12);
    jest
      .spyOn(realComposeDeps, 'release')
      .mockResolvedValue({ flightId: 'flight-1', departsAtMs, arrivesAtMs: departsAtMs + 60_000 });
    await release();

    expect(screen.getByText(/^Released .+\. Due .+\.$/)).toBeTruthy();
    // The note is gone with the bird: there is nothing left here to send twice.
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(screen.getByText('See the birds in the air'));
    expect(mockRouter.replace).toHaveBeenCalledWith('/in-flight');
    expect(mockRouter.push).not.toHaveBeenCalled();
  });

  it('[M5-02] when nobody knows if the bird left, the way to find out is on the screen and keeps the note', async () => {
    jest.useFakeTimers();
    jest.spyOn(realComposeDeps, 'release').mockRejectedValue(new Error('socket closed'));
    await release();

    fireEvent.click(screen.getByText('See the birds in the air'));
    // Pushed, not replaced: coming back finds the note where it was.
    expect(mockRouter.push).toHaveBeenCalledWith('/in-flight');
  });

  it('[M5-02] when the bird surely did not leave, there is no list to look at', async () => {
    jest.useFakeTimers();
    await release();
    expect(screen.getByRole('alert').textContent).toContain('The bird has not left.');
    expect(screen.queryByText('See the birds in the air')).toBeNull();
  });
});
