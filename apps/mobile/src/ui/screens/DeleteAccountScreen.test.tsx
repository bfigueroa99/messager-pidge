import { act, fireEvent, render, screen } from '@testing-library/react';

import { DeleteAccountScreen } from './DeleteAccountScreen';

function show(answer: () => Promise<void> = () => Promise.resolve()) {
  const deleteAccount = jest.fn(answer);
  render(<DeleteAccountScreen deps={{ deleteAccount }} />);
  return deleteAccount;
}

const buttons = () => screen.queryAllByRole('button').map((b) => b.textContent);

describe('deleting an account', () => {
  it('[M0-37] the screen says what goes before anything can be pressed', () => {
    show();
    const said = document.body.textContent!;
    for (const what of ['name', 'home location', 'birds', 'already been read', 'cannot be reversed']) {
      expect(said).toContain(what);
    }
    expect(buttons()).toEqual(['Delete my account']);
  });

  it('[M0-37] it takes a second press, and keeping the account comes first', async () => {
    const deleteAccount = show();
    fireEvent.click(screen.getByText('Delete my account'));
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(buttons()).toEqual(['Keep my account', 'Delete my account']);

    fireEvent.click(screen.getByText('Keep my account'));
    expect(buttons()).toEqual(['Delete my account']);
    expect(deleteAccount).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Delete my account'));
    const last = screen.getByText('Delete my account');
    fireEvent.click(last);
    fireEvent.click(last);
    await screen.findByText('Your account has been deleted.');
    expect(deleteAccount).toHaveBeenCalledTimes(1);
    expect(buttons()).toEqual([]);
  });

  it('[M0-37] Escape keeps the account', () => {
    const deleteAccount = show();
    fireEvent.click(screen.getByText('Delete my account'));
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(buttons()).toEqual(['Delete my account']);
    expect(deleteAccount).not.toHaveBeenCalled();
  });

  it('[M0-37] when nobody confirms the deletion the screen does not claim either way', async () => {
    const deleteAccount = show(() => Promise.reject(new Error('down')));
    fireEvent.click(screen.getByText('Delete my account'));
    fireEvent.click(screen.getByText('Delete my account'));
    await act(async () => undefined);
    expect(screen.getByRole('alert').textContent).toContain('Your account may not have been deleted.');
    expect(screen.queryByText('Your account has been deleted.')).toBeNull();
    // And it can be asked again.
    fireEvent.click(screen.getByText('Delete my account'));
    fireEvent.click(screen.getByText('Delete my account'));
    await act(async () => undefined);
    expect(deleteAccount).toHaveBeenCalledTimes(2);
  });
});
