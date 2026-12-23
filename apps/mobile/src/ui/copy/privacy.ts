import type { Copy } from './strings';

/** One sentence or two of the privacy page, and the tests that show it to be so. */
interface Kept {
  readonly copy: Copy;
  /** Names of tests under `supabase/tests/rls`, as they are written there. */
  readonly provenBy: readonly string[];
}

/**
 * `[M6-08]` What the app keeps about a person, who can read it and until when, and no
 * more than the database does (PRODUCT.md §9.3). `PrivacyScreen.test.tsx` looks every one
 * of these tests up: a sentence whose test is renamed or goes away does not pass, and
 * one that is no longer true fails there first.
 */
export const KEPT: readonly Kept[] = [
  {
    copy: { key: 'privacyHome' },
    provenBy: [
      '[M0-05] snaps a precise GPS fix to a city centroid before storing it',
      '[M0-11] half a coordinate is refused, so a precise latitude or longitude is never stored alone',
    ],
  },
  {
    copy: { key: 'privacyWhoSeesYou' },
    provenBy: [
      "[M0-35] a person's name, city and loft still read as before, by them and by a correspondent",
      '[M0-35] a correspondent cannot read when a person joined, consented or moved',
      '[M0-32] no table a client can read holds when a letter was read or a person was last active',
    ],
  },
  {
    copy: { key: 'privacyInTheAir' },
    provenBy: [
      '[M0-05] the recipient CANNOT read the body of a bird still in the air',
      '[M0-05] the sender can always reread their own note, even mid-flight',
      '[M0-05] a stranger sees nothing at all',
      '[M0-40] once it lands the recipient reads the flight, the message and the note, with the reaper never run',
      '[M0-37] an account with flights can be deleted, and its letters, loft and birds go with it',
    ],
  },
  {
    copy: { key: 'privacyNotEncrypted' },
    provenBy: ['[M6-08] a letter is stored as it was written, so whoever runs the database could read it'],
  },
  {
    copy: { key: 'privacyLost' },
    provenBy: [
      '[M0-05] the note is hard-deleted, not merely hidden',
      '[M0-05] the recipient is never told that a lost message existed',
    ],
  },
  {
    copy: { key: 'privacyFlights' },
    provenBy: [
      '[M0-40] the recipient of a bird in the air reads no flight, no message and no event of it',
      "[M3-01] a delivered bird's arrival time stays readable to both",
      '[M0-05] a stranger sees nothing at all',
    ],
  },
  {
    copy: { key: 'privacyRest' },
    provenBy: [
      "[M6-08] a person's birds are read by nobody else",
      "[M3-05] nobody can list or read another person's invites",
      "[M2-07] nobody can read or write someone else's block",
      "[M0-33] a client cannot write a device row directly, nor read anyone else's",
    ],
  },
  {
    copy: { key: 'privacyLeaving' },
    provenBy: ['[M0-37] an account with flights can be deleted, and its letters, loft and birds go with it'],
  },
];
