import { MAX_NOTE_LENGTH, noteLength, trimNote } from './note';

describe('note', () => {
  it('[M0-31] a character counts once, whatever it takes to store', () => {
    expect(noteLength('')).toBe(0);
    expect(noteLength('Over Nebraska.')).toBe(14);
    expect(noteLength('🐦')).toBe(1);
    expect(noteLength('ñandú 🕊')).toBe(7);
  });

  it('[M0-31] trimming a note never cuts a character in half', () => {
    // One letter first, so every bird after it straddles an even UTF-16 index.
    const trimmed = trimNote(`a${'🐦'.repeat(MAX_NOTE_LENGTH)}`);

    expect(trimmed).toBe(`a${'🐦'.repeat(MAX_NOTE_LENGTH - 1)}`);
    expect(noteLength(trimmed)).toBe(MAX_NOTE_LENGTH);
  });

  it('[M0-31] a note that fits is left as it was written', () => {
    const note = '🐦'.repeat(MAX_NOTE_LENGTH);

    expect(trimNote(note)).toBe(note);
    expect(trimNote('')).toBe('');
  });
});
