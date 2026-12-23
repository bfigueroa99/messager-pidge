import { fireEvent, render, screen } from '@testing-library/react';

import { ReleasedScreen } from './ReleasedScreen';

const RESULT = {
  flightId: 'flight-wren',
  departsAtMs: Date.UTC(2026, 11, 22, 16, 12),
  arrivesAtMs: Date.UTC(2026, 11, 23, 14, 14),
};

describe('ReleasedScreen', () => {
  const open = (onSeeInFlight: () => void = () => undefined, offsetMinutesAt = () => 0) =>
    render(
      <ReleasedScreen recipientName="Ana" result={RESULT} offsetMinutesAt={offsetMinutesAt} onSeeInFlight={onSeeInFlight} />,
    );

  it('[M5-02] confirms a release in the words the product promised', () => {
    open();
    expect(screen.getByText('Released 4:12 PM. Due tomorrow, 2:14 PM.')).toBeTruthy();
    expect(screen.getByText('To Ana')).toBeTruthy();
  });

  it('[M5-02] both times are the viewer\'s own', () => {
    open(undefined, () => -8 * 60);
    expect(screen.getByText('Released 8:12 AM. Due tomorrow, 6:14 AM.')).toBeTruthy();
  });

  it('[M5-02] takes the focus to the confirmation, and leads on to the birds in the air', () => {
    const onSeeInFlight = jest.fn();
    open(onSeeInFlight);
    expect(document.activeElement!.textContent).toBe('Released 4:12 PM. Due tomorrow, 2:14 PM.');
    fireEvent.click(screen.getByRole('button', { name: 'See the birds in the air' }));
    expect(onSeeInFlight).toHaveBeenCalledTimes(1);
  });

  it('[M5-02] offers no way to call the bird back', () => {
    const { container } = open();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(container.textContent).not.toMatch(/undo|recall|cancel|unsend|edit/i);
  });
});
