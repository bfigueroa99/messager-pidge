import { act, fireEvent, render, screen } from '@testing-library/react';

import type { BlockingAnswer } from '../../data/blocking';
import type { BlockingDeps } from '../../data/blocking-deps';
import { BlockingScreen } from './BlockingScreen';

const ANA = { user_id: 'user-ana', display_name: 'Ana' };
const ELI = { user_id: 'user-eli', display_name: 'Eli' };
const NOT_YET: BlockingAnswer = { correspondents: [ANA, ELI], blocked: [] };

/** `answers` is what each change is answered with, in turn: done, unless it is an Error. */
function show(answer: BlockingAnswer | Error, answers: readonly (Error | null)[] = []) {
  const asked: string[] = [];
  const reply = (what: string) => {
    const outcome = answers[asked.length] ?? null;
    asked.push(what);
    return outcome === null ? Promise.resolve() : Promise.reject(outcome);
  };
  const deps: BlockingDeps = {
    read: () => (answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer)),
    block: (id) => reply(`block ${id}`),
    unblock: (id) => reply(`unblock ${id}`),
  };
  render(<BlockingScreen deps={deps} />);
  return asked;
}

const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const buttons = () => screen.queryAllByRole('button').map((button) => button.textContent);

describe('BlockingScreen', () => {
  it('[M6-07] a person can be blocked in two presses, and is gone from the list at once', async () => {
    const asked = show(NOT_YET);
    await screen.findByText('Block Ana');
    press('Block Ana');
    expect(asked).toEqual([]);
    expect(screen.getByText(/^Block Ana\? .*They will not be told\./)).toBeTruthy();

    press('Block Ana');
    expect(asked).toEqual(['block user-ana']);
    expect(await screen.findByText('Ana is blocked.')).toBeTruthy();
    expect(buttons()).toEqual(['Block Eli', 'Unblock Ana']);
  });

  it('[M6-07] nobody is said to be blocked before the loft has answered', async () => {
    show(NOT_YET);
    await screen.findByText('Block Ana');
    press('Block Ana');
    press('Block Ana');
    expect(screen.queryByText('Ana is blocked.')).toBeNull();
    expect(screen.getByText('Blocking Ana.')).toBeTruthy();
    expect(buttons()).toEqual([]);
    await screen.findByText('Ana is blocked.');
  });

  it('[M6-07] a block that did not go through is not shown as one, and can be asked for again', async () => {
    const asked = show(NOT_YET, [new Error('down')]);
    await screen.findByText('Block Ana');
    press('Block Ana');
    press('Block Ana');
    expect((await screen.findByRole('alert')).textContent).toBe(
      'Ana may not be blocked.Check your connection and try again.',
    );
    expect(screen.queryByText('Ana is blocked.')).toBeNull();
    expect(buttons()).toEqual(['Block Ana', 'Block Eli']);

    press('Block Ana');
    expect(screen.queryByRole('alert')).toBeNull();
    press('Block Ana');
    await screen.findByText('Ana is blocked.');
    expect(asked).toEqual(['block user-ana', 'block user-ana']);
  });

  it('[M6-07] who is blocked is there to be unblocked, and goes back where they were', async () => {
    const asked = show({ correspondents: [ELI], blocked: [ANA] }, [new Error('down')]);
    await screen.findByText('People you have blocked:');
    press('Unblock Ana');
    expect((await screen.findByRole('alert')).textContent).toContain('Ana may still be blocked.');
    expect(buttons()).toEqual(['Block Eli', 'Unblock Ana']);

    press('Unblock Ana');
    await screen.findByText('Ana is no longer blocked.');
    expect(asked).toEqual(['unblock user-ana', 'unblock user-ana']);
    expect(buttons()).toEqual(['Block Eli', 'Block Ana']);
    expect(screen.queryByText('People you have blocked:')).toBeNull();
  });

  it('[M6-07] changing one\'s mind blocks nobody, by the button and by Escape', async () => {
    const asked = show(NOT_YET);
    await screen.findByText('Block Ana');
    press('Block Ana');
    // The first of the two, and the filled one.
    expect(buttons()).toEqual(['Do not block', 'Block Ana']);
    press('Do not block');
    expect(buttons()).toEqual(['Block Ana', 'Block Eli']);

    press('Block Eli');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(buttons()).toEqual(['Block Ana', 'Block Eli']);
    expect(asked).toEqual([]);
  });

  it('[M6-07] the focus follows what is said, when the button it was on has gone', async () => {
    show(NOT_YET);
    await screen.findByText('Block Ana');
    for (const said of [/^Block Ana\?/, /^Ana is blocked\./]) {
      press('Block Ana');
      await screen.findByText(said);
      expect(document.activeElement!.textContent).toMatch(said);
    }
  });

  it('[M6-07] two taps in one pass ask once', async () => {
    const asked = show(NOT_YET);
    await screen.findByText('Block Ana');
    press('Block Ana');
    const button = screen.getByRole('button', { name: 'Block Ana' });
    await act(async () => {
      button.click();
      button.click();
    });
    expect(asked).toEqual(['block user-ana']);
  });

  it('[M6-07] a loft that cannot be reached is said, and not that there is nobody', async () => {
    show(new Error('down'));
    expect((await screen.findByRole('alert')).textContent).toBe('The loft cannot be reached.');
    expect(screen.queryByText('There is nobody to block.')).toBeNull();
  });

  it('[M6-07] somebody read as both is blocked, and there once', async () => {
    show({ correspondents: [ANA, ELI], blocked: [ANA] });
    await screen.findByText('Unblock Ana');
    expect(buttons()).toEqual(['Block Eli', 'Unblock Ana']);
  });
});
