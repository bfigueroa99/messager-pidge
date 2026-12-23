import { act, fireEvent, render, screen } from '@testing-library/react';

import type { OpenLoftDeps, OpenLoftResult } from '../../data/open-loft-deps';
import { OpenLoftScreen } from './OpenLoftScreen';

const DANA = ['dana', 'Dana', 'Wren', 'Sparrow', 'Ash'];

function show(answer: () => Promise<OpenLoftResult> = () => Promise.resolve('opened')) {
  const openLoft = jest.fn<ReturnType<OpenLoftDeps['openLoft']>, Parameters<OpenLoftDeps['openLoft']>>(answer);
  const onOpened = jest.fn();
  render(<OpenLoftScreen deps={{ openLoft }} onOpened={onOpened} />);
  return { openLoft, onOpened };
}

const fields = () => screen.getAllByRole<HTMLInputElement>('textbox');
const written = () => fields().map((field) => field.value);
const write = (values: readonly string[]) =>
  values.forEach((value, i) => fireEvent.change(fields()[i]!, { target: { value } }));
const press = () => fireEvent.click(screen.getByRole('button', { name: 'Open the loft' }));
const settle = () => act(async () => undefined);

describe('opening a loft', () => {
  it('[M6-02] three birds are named and the loft is opened with exactly those names, and then a town is chosen', async () => {
    const { openLoft, onOpened } = show();
    expect(fields().map((field) => field.getAttribute('aria-label'))).toEqual([
      'Handle',
      'Your name',
      'First bird',
      'Second bird',
      'Third bird',
    ]);
    write(['dana', 'Dana', ' Wren', 'Old Sparrow', 'Ash']);
    press();
    expect(openLoft.mock.calls).toEqual([
      [{ handle: 'dana', displayName: 'Dana', birdNames: ['Wren', 'Old Sparrow', 'Ash'] }],
    ]);
    expect(onOpened).not.toHaveBeenCalled();
    await settle();
    expect(onOpened).toHaveBeenCalledTimes(1);
  });

  it('[M6-02] a name the database would refuse is said to be so before anything is asked of it', () => {
    const { openLoft } = show();
    // Nobody is told off before they have finished.
    expect(document.body.textContent).not.toMatch(/characters|has this name/);
    write(['Dana', '', 'Wren', 'wren', '']);
    press();
    expect(openLoft).not.toHaveBeenCalled();
    expect(fields().map((field) => field.getAttribute('aria-label'))).toEqual([
      'Handle. A handle is 3 to 20 small letters, digits or underscores.',
      'Your name. A name is 1 to 40 characters, none of them hidden.',
      'First bird',
      'Second bird. Another bird has this name.',
      'Third bird. A bird has a name of 1 to 24 characters, none of them hidden.',
    ]);
    for (const said of ['Another bird has this name.', 'A name is 1 to 40 characters, none of them hidden.']) {
      expect(screen.getByText(said)).toBeTruthy();
    }
  });

  it('[M6-02] the reader is taken to the first field with something wrong, every time', () => {
    show();
    write(['dana', 'Dana', 'Wren', 'wren', '']);
    press();
    expect(document.activeElement).toBe(fields()[3]);
    fields()[0]!.focus();
    press();
    expect(document.activeElement).toBe(fields()[3]);
    // What was wrong stops being said as soon as it is right.
    write(['dana', 'Dana', 'Wren', 'Sparrow']);
    expect(screen.queryByText('Another bird has this name.')).toBeNull();
  });

  it('[M6-02] a loft that could not be opened keeps what was written, and can be asked for again', async () => {
    const { openLoft, onOpened } = show(() => Promise.reject(new Error('down')));
    write(DANA);
    press();
    await settle();
    expect(screen.getByRole('alert').textContent).toContain('The loft cannot be reached.');
    expect(written()).toEqual(DANA);
    expect(onOpened).not.toHaveBeenCalled();
    press();
    await settle();
    expect(openLoft).toHaveBeenCalledTimes(2);
  });

  it('[M6-02] two presses open one loft', async () => {
    const { openLoft, onOpened } = show();
    write(DANA);
    const button = screen.getByRole('button', { name: 'Open the loft' });
    act(() => {
      button.click();
      button.click();
    });
    await settle();
    expect(openLoft).toHaveBeenCalledTimes(1);
    expect(onOpened).toHaveBeenCalledTimes(1);
  });

  it('[M6-02] a handle somebody has is said beside the handle, until another is written', async () => {
    show(() => Promise.resolve('handleTaken'));
    write(DANA);
    press();
    await settle();
    expect(fields()[0]!.getAttribute('aria-label')).toBe('Handle. Somebody else has this handle.');
    expect(document.activeElement).toBe(fields()[0]);
    expect(written()).toEqual(DANA);
    write(['dana2']);
    expect(screen.queryByText('Somebody else has this handle.')).toBeNull();
  });

  it('[M6-02] a loft opened by a press whose answer was lost is said to be open, and leads on', async () => {
    const { onOpened } = show(() => Promise.resolve('alreadyOpen'));
    write(DANA);
    press();
    await settle();
    expect(screen.getByRole('alert').textContent).toBe('This loft is already open.');
    expect(onOpened).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Set your home location' }));
    expect(onOpened).toHaveBeenCalledTimes(1);
  });
});
