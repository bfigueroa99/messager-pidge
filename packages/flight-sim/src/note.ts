/** PRODUCT.md §6: "Message length | 280 chars". */
export const MAX_NOTE_LENGTH = 280;

/**
 * How long a note is, counted as the database counts it: Postgres `length()`
 * counts code points, while a JavaScript string's `.length` counts UTF-16
 * units, so an emoji would cost two on the screen and one in the check on
 * `message_bodies`.
 */
export function noteLength(text: string): number {
  return Array.from(text).length;
}

/**
 * The note cut to what a bird can carry. Cuts between code points, never
 * through one: half a surrogate pair is not a character, and Postgres refuses
 * the text that holds it.
 */
export function trimNote(text: string): string {
  return Array.from(text).slice(0, MAX_NOTE_LENGTH).join('');
}
