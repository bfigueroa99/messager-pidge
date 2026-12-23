import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react';

import { KEPT } from '../copy/privacy';
import { t } from '../copy/strings';
import { PrivacyScreen } from './PrivacyScreen';

const RLS = join(__dirname, '..', '..', '..', '..', '..', 'supabase', 'tests', 'rls');

/** The name of every test that runs: one that is left out does not begin this way. */
function testNames(): Set<string> {
  const names = readdirSync(RLS)
    .filter((file) => file.endsWith('.test.ts'))
    .flatMap((file) => [...readFileSync(join(RLS, file), 'utf8').matchAll(/^\s*it\((['"`])((?:\\.|(?!\1).)+)\1/gm)])
    .map((match) => match[2]!.replace(/\\(.)/g, '$1'));
  return new Set(names);
}

describe('PrivacyScreen', () => {
  it('[M6-08] the page says what is kept, who reads it and until when', () => {
    const { container } = render(<PrivacyScreen />);
    const page = container.textContent!;
    for (const kept of [/home is kept as a town/, /your name and your town/, /your birds/, /your invites/, /blocked/]) {
      expect(page).toMatch(kept);
    }
    expect(page).toMatch(/only you can read it/);
    expect(page).toMatch(/Letters that arrive are kept until one of you deletes their account/);
    expect(page).toMatch(/the text of its letter is deleted/);
  });

  it('[M6-08] it says that letters are not end-to-end encrypted, and who could read them', () => {
    render(<PrivacyScreen />);
    expect(
      screen.getByText('Letters are not end-to-end encrypted. Whoever runs the app’s database could read them.'),
    ).toBeTruthy();
  });

  it('[M6-08] every sentence about the database names a test that exists', () => {
    const names = testNames();
    expect(names.size).toBeGreaterThan(80);
    for (const { copy, provenBy } of KEPT) {
      expect(provenBy.length).toBeGreaterThan(0);
      for (const name of provenBy) expect({ copy: copy.key, name, exists: names.has(name) }).toEqual({ copy: copy.key, name, exists: true });
    }
  });

  it('[M6-08] the page says nothing that is not on that list', () => {
    const { container } = render(<PrivacyScreen />);
    const said = [t({ key: 'privacyTitle' }), ...KEPT.map(({ copy }) => t(copy))].join('');
    expect(container.textContent).toBe(said);
  });
});
