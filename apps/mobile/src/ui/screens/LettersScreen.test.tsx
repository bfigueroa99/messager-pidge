import { act, fireEvent, render, screen } from '@testing-library/react';

import type { LetterRow } from '../../data/letters';
import { createFakeLettersDeps } from '../../data/letters-deps';
import { LetterScreen } from './LetterScreen';
import { LettersScreen } from './LettersScreen';

const utc = () => 0;

const row = (flight_id: string, sender_name: string, day: number, body: string): LetterRow => ({
  flight_id,
  sender_name,
  arrives_at: new Date(Date.UTC(2026, 11, day, 23, 30)).toISOString(),
  body,
});

// As the database gives them: the newest first.
const LETTERS = [row('f3', 'Ana', 22, 'The third.'), row('f2', 'Eli', 9, 'The second.'), row('f1', 'Ana', 2, 'The first.')];

describe('letters that have arrived', () => {
  it('[M4-03] each arrived letter reads "A pigeon has arrived from …", newest first', async () => {
    render(<LettersScreen deps={createFakeLettersDeps(LETTERS)} offsetMinutesAt={utc} onOpen={() => undefined} />);
    await screen.findByText('A pigeon has arrived from Eli.');
    expect(screen.getAllByRole('button').map((b) => Array.from(b.children).map((line) => line.textContent))).toEqual([
      ['A pigeon has arrived from Ana.', 'December 22, 2026'],
      ['A pigeon has arrived from Eli.', 'December 9, 2026'],
      ['A pigeon has arrived from Ana.', 'December 2, 2026'],
    ]);
  });

  it('[M4-03] the list shows no count, badge or read state', async () => {
    const list = () => (
      <LettersScreen deps={createFakeLettersDeps(LETTERS)} offsetMinutesAt={utc} onOpen={() => undefined} />
    );
    const { container, unmount } = render(list());
    fireEvent.click((await screen.findAllByRole('button'))[0]!);
    const before = container.innerHTML;
    expect(container.textContent).not.toMatch(/\bnew\b|unread|\bread\b|\b3\b|The third/i);
    // One was opened; coming back finds the same list, line for line.
    unmount();
    const again = render(list());
    await screen.findAllByRole('button');
    expect(again.container.innerHTML).toBe(before);
    // And the lines themselves differ in nothing but their words.
    expect(new Set(screen.getAllByRole('button').map((b) => b.className)).size).toBe(1);
  });

  it('[M4-03] opening one shows the arrival scene, with its own letter', async () => {
    const opened: string[] = [];
    const deps = createFakeLettersDeps(LETTERS);
    const list = render(<LettersScreen deps={deps} offsetMinutesAt={utc} onOpen={(id) => opened.push(id)} />);
    fireEvent.click(await screen.findByText('A pigeon has arrived from Eli.'));
    expect(opened).toEqual(['f2']);
    list.unmount();

    render(<LetterScreen deps={deps} flightId={opened[0]!} offsetMinutesAt={utc} />);
    expect((await screen.findByTestId('arrival-screen')).textContent).toBe('A pigeon has arrived from Eli.The second.');
  });

  it('[M1-21] a letter opened after it landed is there from the first answer, and nothing comes before it', async () => {
    const { container } = render(<LetterScreen deps={createFakeLettersDeps(LETTERS)} flightId="f3" offsetMinutesAt={utc} />);
    expect(container.textContent).toBe('');
    await act(async () => undefined);
    expect(container.textContent).toBe('A pigeon has arrived from Ana.The third.');
  });

  it('[M4-03] a letter that is not there gives no reason', async () => {
    render(<LetterScreen deps={createFakeLettersDeps(LETTERS)} flightId="lost" offsetMinutesAt={utc} />);
    expect(await screen.findByText('This letter is not here.')).toBeTruthy();
  });

  it('[M4-03] with none, or with the loft out of reach, the screen says which', async () => {
    const none = render(<LettersScreen deps={createFakeLettersDeps([])} offsetMinutesAt={utc} onOpen={() => undefined} />);
    expect(await screen.findByText('No pigeon has arrived yet.')).toBeTruthy();
    none.unmount();

    const down = createFakeLettersDeps(new Error('down'));
    const list = render(<LettersScreen deps={down} offsetMinutesAt={utc} onOpen={() => undefined} />);
    expect((await screen.findByRole('alert')).textContent).toBe('The loft cannot be reached.');
    list.unmount();
    render(<LetterScreen deps={down} flightId="f1" offsetMinutesAt={utc} />);
    expect((await screen.findByRole('alert')).textContent).toBe('The loft cannot be reached.');
  });
});
