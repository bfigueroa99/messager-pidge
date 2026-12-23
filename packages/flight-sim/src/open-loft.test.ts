import { hasLoftFaults, loftFaults, tidyLoft, type LoftForm } from './open-loft';

const DANA: LoftForm = { handle: 'dana', displayName: 'Dana', birdNames: ['Wren', 'Sparrow', 'Ash'] };
const faultsOf = (part: Partial<LoftForm>) => loftFaults(tidyLoft({ ...DANA, ...part }));

describe('what a loft can be opened with', () => {
  it('[M6-02] three names, a handle and a name of one’s own have nothing wrong with them', () => {
    expect(faultsOf({})).toEqual({ handle: false, displayName: false, birdNames: [null, null, null] });
    expect(hasLoftFaults(faultsOf({}))).toBe(false);
  });

  it('[M6-02] each thing wrong is told of the field it is in', () => {
    for (const handle of ['', 'da', 'x'.repeat(21), 'Dana', 'da na', 'dañ']) {
      expect([handle, faultsOf({ handle }).handle]).toEqual([handle, true]);
    }
    for (const displayName of ['', '   ', 'x'.repeat(41)]) {
      expect([displayName, faultsOf({ displayName }).displayName]).toEqual([displayName, true]);
    }
    expect(faultsOf({ birdNames: ['', 'x'.repeat(25), 'W\u200Bren'] }).birdNames).toEqual([
      'unusable',
      'unusable',
      'unusable',
    ]);
    expect(faultsOf({ birdNames: ['Wren', 'Ash', ' wren\u00A0'] }).birdNames).toEqual([null, null, 'twice']);
    for (const part of [{ handle: '' }, { displayName: '' }, { birdNames: ['A', 'A', 'B'] as const }]) {
      expect(hasLoftFaults(faultsOf(part))).toBe(true);
    }
  });

  it('[M6-02] a length is counted in characters, and an accent is one however it is typed', () => {
    expect(faultsOf({ birdNames: ['🕊'.repeat(24), 'Zoe\u0308', 'Ash'] }).birdNames).toEqual([null, null, null]);
    expect(faultsOf({ birdNames: ['Zo\u00EB', 'Zoe\u0308', 'Ash'] }).birdNames).toEqual([null, 'twice', null]);
  });

  it('[M6-02] the form is tidied at its ends and nowhere else', () => {
    expect(tidyLoft({ handle: ' dana ', displayName: '\u3000Dana  Reyes ', birdNames: ['Old  Wren ', 'B', 'C'] })).toEqual({
      handle: 'dana',
      displayName: 'Dana  Reyes',
      birdNames: ['Old  Wren', 'B', 'C'],
    });
  });
});
