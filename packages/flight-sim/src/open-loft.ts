import { noteLength } from './note';

/** What `open_loft` (0016) takes: a handle, a name, and three birds (PRODUCT.md §7). */
export interface LoftForm {
  readonly handle: string;
  readonly displayName: string;
  readonly birdNames: readonly [string, string, string];
}

export type BirdNameFault = 'unusable' | 'twice';

export interface LoftFaults {
  readonly handle: boolean;
  readonly displayName: boolean;
  readonly birdNames: readonly (BirdNameFault | null)[];
}

const MAX_BIRD_NAME_LENGTH = 24;
const MAX_DISPLAY_NAME_LENGTH = 40;

const HANDLE = /^[a-z0-9_]{3,20}$/;
/** Every Unicode space, and not `\s`, which takes in the byte order mark: that one
 * is among the hidden characters, and is refused and not trimmed. */
const EDGE_SPACE = /^[\t-\r \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+|[\t-\r \u0085\u00A0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+$/g;
/** Two names that differ by one of these read as the same name. The list is 0016's. */
const HIDDEN_IN_A_BIRD = /[\p{Cc}\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/u;
/** The list is 0033's: a person's name may be written with the joiners. */
const HIDDEN_IN_A_PERSON = /[\p{Cc}\u00AD\u061C\u200B\u200E\u200F\u2028-\u202E\u2060-\u206F\u3164\uFEFF]/u;
/** But not with them alone. */
const NOTHING_TO_READ = /^[\s\u200C\u200D]*$/;

const tidy = (text: string): string => text.normalize('NFC').replace(EDGE_SPACE, '');

/** The form as it is asked for and as it is judged: no spaces at the ends, and one
 * spelling for each accented letter. */
export function tidyLoft({ handle, displayName, birdNames: [first, second, third] }: LoftForm): LoftForm {
  return {
    handle: tidy(handle),
    displayName: tidy(displayName),
    birdNames: [tidy(first), tidy(second), tidy(third)],
  };
}

/**
 * `[M6-02]` What `open_loft` would refuse in a tidied form, so that a screen can say
 * it beside the field. The database still decides: a form this passes and that
 * refuses is a mistake here, and `loft-form.test.ts` puts the same forms to both.
 */
export function loftFaults({ handle, displayName, birdNames }: LoftForm): LoftFaults {
  const lower = birdNames.map((name) => name.toLowerCase());
  return {
    handle: !HANDLE.test(handle),
    displayName:
      NOTHING_TO_READ.test(displayName) ||
      noteLength(displayName) > MAX_DISPLAY_NAME_LENGTH ||
      HIDDEN_IN_A_PERSON.test(displayName),
    birdNames: birdNames.map((name, i) => {
      if (name === '' || noteLength(name) > MAX_BIRD_NAME_LENGTH || HIDDEN_IN_A_BIRD.test(name)) return 'unusable';
      // Said of the later one: the first to have a name keeps it.
      return lower.indexOf(lower[i]!) < i ? 'twice' : null;
    }),
  };
}

export function hasLoftFaults({ handle, displayName, birdNames }: LoftFaults): boolean {
  return handle || displayName || birdNames.some((fault) => fault !== null);
}
