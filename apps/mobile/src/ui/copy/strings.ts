/**
 * The single catalogue of user-facing copy, per `docs/PRODUCT.md` §5. Every
 * row of the tone-of-voice table gets one variant here. Nothing under
 * `apps/mobile/src/ui/**` or `apps/mobile/app/**` may write a literal string
 * into a JSX text node directly — `eslint.config.mjs`'s voice guard enforces
 * that mechanically — so this file is the only place that copy can live, and
 * the only place it needs review against the tone-of-voice table.
 *
 * No runtime i18n dependency: `Copy` is a flat, exhaustive discriminated
 * union (one variant per tone-of-voice row) and `t()` is a plain function
 * over it. A call site names its variant by `key` and TypeScript then
 * requires exactly that variant's own fields — no cast needed in either
 * direction, and adding a row that `t()`'s `switch` does not handle is a
 * compile error, not a silent gap.
 */

export type Copy =
  /** Tone-of-voice table row: "Send confirmed". */
  | { key: 'sendConfirmed'; releasedAt: string; dueAt: string }
  /** Tone-of-voice table row: "In flight". */
  /** `weatherNote` is `null` while no weather is on record for the flight
   * (M5-02): the line says where the bird is and leaves the rest unsaid. */
  | { key: 'inFlight'; locationNote: string; weatherNote: string | null }
  /** Tone-of-voice table row: "Arrival". */
  | { key: 'arrival'; senderName: string }
  /** Tone-of-voice table row: "Death". The note itself is never named or
   * quoted — see INV-2 and `docs/PRODUCT.md` §5. */
  | { key: 'death'; birdName: string; place: string; time: string }
  /** Tone-of-voice table row: "Loft empty". */
  | { key: 'loftEmpty'; birdName: string; dueAt: string }
  /** Tone-of-voice table row: "Offline". */
  | { key: 'offline' }
  /** What a screen reader says for the chart and for the flight card (M5-04):
   * the same facts as on the screen, in whole words. `timeLeft` and
   * `distance` are `formatEtaSpoken`'s and `formatDistanceSpoken`'s. */
  | { key: 'flightMapLabel'; originName: string; destinationName: string; timeLeft: string }
  | { key: 'flightCardLabel'; originName: string; destinationName: string; timeLeft: string; distance: string }
  /** The birds a person has in the air (M5-02). `birdName` is `null` for a
   * flight released without naming a bird; the label is the line and its time
   * as a screen reader says them. `inFlightGone` gives no reason on purpose: it is
   * for as long as the database has not said (INV-5). Then it is `sentArrived` or
   * `death` (M6-03). */
  | { key: 'seeInFlight' }
  /** The first screen (M6-01): over what is about the account. Plain English. */
  | { key: 'homeAccount' }
  | { key: 'inFlightTitle' }
  | { key: 'inFlightBird'; birdName: string | null; recipientName: string }
  | { key: 'inFlightBirdLabel'; birdName: string | null; recipientName: string; timeLeft: string }
  | { key: 'inFlightEmpty' }
  | { key: 'inFlightGone' }
  | { key: 'sentArrived'; birdName: string | null; recipientName: string; time: string }
  /** The feed under the flight card (M6-04): what a screen reader calls it, and
   * one line of it, in §7's own form. `text` is `dispatches`'. */
  | { key: 'passageLabel' }
  | { key: 'passageLine'; time: string; text: string }
  /** Follows `offline` on the loft picker and the invite screen (M5-05): what
   * to do about it, in the plain English §5 asks of both. */
  | { key: 'checkConnection' }
  /** The titles of pages whose own heading does not name them out of context:
   * compose is headed "To Ana", and a flight by its two ends (M5-10). */
  | { key: 'composePageTitle' }
  | { key: 'flightPageTitle' }
  | { key: 'flightDemoPageTitle' }
  /** Loft picker screen (M1-03). Location is account/privacy-adjacent — the
   * consent-boundary exception in §5 applies, so this and the two variants
   * below are plain, literal English, not in-fiction copy. */
  | { key: 'loftPickerTitle' }
  | { key: 'loftPickerSearchLabel' }
  | { key: 'loftPickerNoResults' }
  | { key: 'loftPickerPrivacyNote' }
  /** What the tick beside the saved city means, for whoever cannot see it. */
  | { key: 'loftPickerSaved'; city: string }
  /** Compose screen (M1-07). In-fiction, unlike the loft picker above — this
   * is the release itself, not an account/privacy boundary. */
  | { key: 'composeTitle'; recipientName: string }
  | { key: 'composeNotePlaceholder' }
  | { key: 'composeReleaseLabel' }
  | { key: 'composeKeepWritingLabel' }
  /** The pre-release confirmation: states the previewed due time and that
   * the bird cannot be called back. `dueIn` is `formatAboutDuration`'s
   * ("22 hours"), not `formatEta`'s: "22h away" is what a bird already on its
   * way reads as (M5-07). */
  | { key: 'composeConfirm'; dueIn: string }
  /** Shown for the ~1.2s release ceremony (`DURATIONS_MS.release`). */
  | { key: 'composeReleasing' }
  /** What became of the note and the bird when a release does not go through
   * (M5-05), and what to do. `composeNotReached` and `composeUnanswered`
   * follow the `offline` line; `composeRefused` stands alone, because the
   * loft was reached and its answer was no. */
  | { key: 'composeNotReached' }
  | { key: 'composeRefused' }
  | { key: 'composeUnanswered' }
  /** The Columbarium (M2-04, PRODUCT.md §7): every bird you have lost, in
   * the §5 voice. One line per bird; the note is never named. `place` is
   * `null` when there is no fatal flight on record to place it. */
  | { key: 'columbariumTitle' }
  | { key: 'columbariumEntry'; birdName: string; years: string; distance: string; place: string | null }
  | { key: 'columbariumEmpty' }
  /** The Atlas (M6-06, PRODUCT.md §7): every route your birds have flown. The
   * chart is one image to a screen reader, and the routes follow it in words. */
  | { key: 'atlasTitle' }
  | { key: 'atlasChart' }
  | { key: 'atlasRoute'; originName: string; destinationName: string; timesFlown: number; lastFlownOn: string }
  | { key: 'atlasEmpty' }
  /** The loft (M3-04, PRODUCT.md §7): each living bird home or due back.
   * `loftEmpty` above is §5's row for when none is home; `loftEmptyNoneDue`
   * is a loft whose birds are all lost — §5 has no row for it, so it says
   * only the first half of that row and invents nothing. */
  | { key: 'loftTitle' }
  | { key: 'loftBirdHome'; birdName: string }
  | { key: 'loftBirdAway'; birdName: string; dueAt: string }
  | { key: 'loftEmptyNoneDue' }
  /** Invites (M3-06, PRODUCT.md §8: invite-link only). Who can reach you is
   * a permission boundary, so §5's exception applies: plain, literal
   * English, saying exactly what the link does. */
  | { key: 'inviteTitle' }
  | { key: 'inviteMakeLabel' }
  | { key: 'inviteLinkNote' }
  | { key: 'inviteAcceptPlaceholder' }
  | { key: 'inviteAcceptLabel' }
  | { key: 'inviteNotALink' }
  | { key: 'inviteCannotBeUsed' }
  /** Who you can write to (M4-02). The lines about a home location are about
   * the account, so they are plain (§5's exception). `writeToNobody` says no
   * more than that: a person who cannot be written to is not told apart from
   * one who is not there. */
  | { key: 'correspondentsTitle' }
  | { key: 'correspondent'; name: string; city: string | null }
  | { key: 'correspondentNoLoft'; name: string }
  | { key: 'correspondentsNoHome' }
  | { key: 'correspondentsEmpty' }
  | { key: 'writeToNobody' }
  /** Letters that have arrived (M4-03). Each line of the list is `arrival`,
   * §5's own. `letterNotHere` gives no reason on purpose (§6). */
  | { key: 'lettersTitle' }
  | { key: 'letterPageTitle' }
  | { key: 'lettersEmpty' }
  | { key: 'letterNotHere' }
  /** Opening a loft (M6-02): what `open_loft` takes, and what it would refuse. */
  | { key: 'openLoftTitle' }
  | { key: 'openLoftNote' }
  | { key: 'openLoftHandle' }
  | { key: 'openLoftHandleRule' }
  | { key: 'openLoftHandleTaken' }
  | { key: 'openLoftName' }
  | { key: 'openLoftNameRule' }
  | { key: 'openLoftBird'; place: 0 | 1 | 2 }
  | { key: 'openLoftBirdRule' }
  | { key: 'openLoftBirdTwice' }
  | { key: 'openLoftLabel' }
  | { key: 'openLoftAlready' }
  /** Deleting an account (M0-37): plain, literal English, by §5's exception. */
  | { key: 'deleteAccountTitle' }
  | { key: 'deleteAccountWhatGoes' }
  | { key: 'deleteAccountLabel' }
  | { key: 'deleteAccountKeepLabel' }
  | { key: 'deleteAccountConfirm' }
  | { key: 'deleteAccountDeleting' }
  | { key: 'deleteAccountDone' }
  | { key: 'deleteAccountNotDone' }
  /** Blocking somebody (M6-07, PRODUCT.md §9.5), in plain English too. */
  | { key: 'blockingTitle' }
  | { key: 'blockingWhat' }
  | { key: 'blockingNobody' }
  | { key: 'blockedPeople' }
  | { key: 'blockLabel'; name: string }
  | { key: 'blockKeepLabel' }
  | { key: 'blockConfirm'; name: string }
  | { key: 'blocking'; name: string }
  | { key: 'blocked'; name: string }
  | { key: 'blockNotDone'; name: string }
  | { key: 'unblockLabel'; name: string }
  | { key: 'unblocking'; name: string }
  | { key: 'unblocked'; name: string }
  | { key: 'unblockNotDone'; name: string }
  /** What is kept about a person (M6-08, PRODUCT.md §9.3), in plain English too. Each of
   * these stands beside its tests in `privacy.ts`. */
  | { key: 'privacyTitle' }
  | { key: 'privacyHome' }
  | { key: 'privacyWhoSeesYou' }
  | { key: 'privacyInTheAir' }
  | { key: 'privacyNotEncrypted' }
  | { key: 'privacyLost' }
  | { key: 'privacyFlights' }
  | { key: 'privacyRest' }
  | { key: 'privacyLeaving' };

function birdAndRecipient({ birdName, recipientName }: { birdName: string | null; recipientName: string }): string {
  return birdName === null ? `To ${recipientName}` : `${birdName}, to ${recipientName}`;
}

export function t(copy: Copy): string {
  switch (copy.key) {
    case 'sendConfirmed':
      return `Released ${copy.releasedAt}. Due ${copy.dueAt}.`;
    case 'inFlight':
      return copy.weatherNote === null ? `${copy.locationNote}.` : `${copy.locationNote}. ${copy.weatherNote}.`;
    case 'arrival':
      return `A pigeon has arrived from ${copy.senderName}.`;
    case 'death':
      return `${copy.birdName} did not arrive. Taken near ${copy.place}, at ${copy.time}. The note was not recovered.`;
    case 'loftEmpty':
      return `The loft is empty. ${copy.birdName} is due home at ${copy.dueAt}.`;
    case 'offline':
      return 'The loft cannot be reached.';
    case 'flightMapLabel':
      return `A pigeon from ${copy.originName} to ${copy.destinationName}, ${copy.timeLeft}.`;
    case 'flightCardLabel':
      return `${copy.originName} to ${copy.destinationName}, ${copy.timeLeft}. ${copy.distance}.`;
    case 'seeInFlight':
      return 'See the birds in the air';
    case 'homeAccount':
      return 'Your account';
    case 'inFlightTitle':
      return 'In the air';
    case 'inFlightBird':
      return birdAndRecipient(copy);
    case 'inFlightBirdLabel':
      return `${birdAndRecipient(copy)}, ${copy.timeLeft}.`;
    case 'inFlightEmpty':
      return 'No bird is in the air.';
    case 'inFlightGone':
      return 'This bird is no longer in the air.';
    case 'sentArrived':
      return `${copy.birdName ?? 'The bird'} reached ${copy.recipientName} at ${copy.time}.`;
    case 'passageLabel':
      return 'The flight so far';
    case 'passageLine':
      return `${copy.time} — ${copy.text}`;
    case 'checkConnection':
      return 'Check your connection and try again.';
    case 'composePageTitle':
      return 'Write a note';
    case 'flightPageTitle':
      return 'A bird in the air';
    case 'flightDemoPageTitle':
      return 'A demonstration flight';
    case 'loftPickerTitle':
      return 'Set your home location';
    case 'loftPickerSearchLabel':
      return 'Search for a city';
    case 'loftPickerNoResults':
      return 'No matching cities.';
    case 'loftPickerPrivacyNote':
      return 'Only the city you select is stored, never your exact location. You can set this to any city, not necessarily where you live.';
    case 'loftPickerSaved':
      return `${copy.city}, your home location`;
    case 'composeTitle':
      return `To ${copy.recipientName}`;
    case 'composeNotePlaceholder':
      return 'Write your note.';
    case 'composeReleaseLabel':
      return 'Release';
    case 'composeKeepWritingLabel':
      return 'Keep writing';
    case 'composeConfirm':
      return `Due in about ${copy.dueIn}. This bird cannot be called back once released.`;
    case 'composeReleasing':
      return 'Releasing.';
    case 'composeNotReached':
      return 'Your note is safe. The bird has not left. Try again.';
    case 'composeRefused':
      return 'The loft did not release the bird. Your note is safe. Try again later.';
    case 'composeUnanswered':
      return 'Your note is safe. The bird may already have left.';
    case 'columbariumTitle':
      return 'The Columbarium';
    case 'columbariumEntry':
      return copy.place === null
        ? `${copy.birdName}. ${copy.years}. ${copy.distance}.`
        : `${copy.birdName}. ${copy.years}. ${copy.distance}. Fell near ${copy.place}.`;
    case 'columbariumEmpty':
      return 'No bird has been lost.';
    case 'atlasTitle':
      return 'The Atlas';
    case 'atlasChart':
      return 'A chart of every route your birds have flown. The same routes follow in words.';
    case 'atlasRoute': {
      const flown = copy.timesFlown === 1 ? 'Flown once, on' : `Flown ${copy.timesFlown} times, last on`;
      return `${copy.originName} to ${copy.destinationName}. ${flown} ${copy.lastFlownOn}.`;
    }
    case 'atlasEmpty':
      return 'No route has been flown.';
    case 'loftTitle':
      return 'The loft';
    case 'loftBirdHome':
      return `${copy.birdName} is in the loft.`;
    case 'loftBirdAway':
      return `${copy.birdName} is due home at ${copy.dueAt}.`;
    case 'loftEmptyNoneDue':
      return 'The loft is empty.';
    case 'inviteTitle':
      return 'Invite someone';
    case 'inviteMakeLabel':
      return 'Make an invite link';
    case 'inviteLinkNote':
      return 'The first person to accept this link can write to you, and you to them. It works once. Send it only to the person you mean.';
    case 'inviteAcceptPlaceholder':
      return 'Paste an invite link';
    case 'inviteAcceptLabel':
      return 'Accept invite';
    case 'inviteNotALink':
      return 'That is not an invite link.';
    case 'inviteCannotBeUsed':
      return 'This invite cannot be used.';
    case 'correspondentsTitle':
      return 'Write to someone';
    case 'correspondent':
      return copy.city === null ? copy.name : `${copy.name}, ${copy.city}`;
    case 'correspondentNoLoft':
      return `${copy.name} has not set a home location yet, so no bird can reach them.`;
    case 'correspondentsNoHome':
      return 'Set your home location first. It is where your birds leave from.';
    case 'correspondentsEmpty':
      return 'There is nobody to write to yet. The first step is an invite.';
    case 'writeToNobody':
      return 'No bird can leave from here. Choose who to write to.';
    case 'lettersTitle':
      return 'Your letters';
    case 'letterPageTitle':
      return 'A letter';
    case 'lettersEmpty':
      return 'No pigeon has arrived yet.';
    case 'letterNotHere':
      return 'This letter is not here.';
    case 'openLoftTitle':
      return 'Open a loft';
    case 'openLoftNote':
      return 'A loft holds three birds. The names you give them cannot be changed.';
    case 'openLoftHandle':
      return 'Handle';
    case 'openLoftHandleRule':
      return 'A handle is 3 to 20 small letters, digits or underscores.';
    case 'openLoftHandleTaken':
      return 'Somebody else has this handle.';
    case 'openLoftName':
      return 'Your name';
    case 'openLoftNameRule':
      return 'A name is 1 to 40 characters, none of them hidden.';
    case 'openLoftBird':
      return (['First bird', 'Second bird', 'Third bird'] as const)[copy.place];
    case 'openLoftBirdRule':
      return 'A bird has a name of 1 to 24 characters, none of them hidden.';
    case 'openLoftBirdTwice':
      return 'Another bird has this name.';
    case 'openLoftLabel':
      return 'Open the loft';
    case 'openLoftAlready':
      return 'This loft is already open.';
    case 'deleteAccountTitle':
      return 'Delete your account';
    case 'deleteAccountWhatGoes':
      return 'This deletes your name, your home location, your birds, and every note you have written or received, including notes that have already been read. The people you wrote to will no longer have them. It cannot be reversed.';
    case 'deleteAccountLabel':
      return 'Delete my account';
    case 'deleteAccountKeepLabel':
      return 'Keep my account';
    case 'deleteAccountConfirm':
      return 'Delete your account and everything in it now? It cannot be reversed.';
    case 'deleteAccountDeleting':
      return 'Deleting your account.';
    case 'deleteAccountDone':
      return 'Your account has been deleted.';
    case 'deleteAccountNotDone':
      return 'Your account may not have been deleted.';
    case 'blockingTitle':
      return 'Block someone';
    case 'blockingWhat':
      return 'You do not see anything from someone you have blocked. They are not told. You can unblock them here.';
    case 'blockingNobody':
      return 'There is nobody to block.';
    case 'blockedPeople':
      return 'People you have blocked:';
    case 'blockLabel':
      return `Block ${copy.name}`;
    case 'blockKeepLabel':
      return 'Do not block';
    case 'blockConfirm':
      return `Block ${copy.name}? You will not see their letters, including those that have already arrived. They will not be told.`;
    case 'blocking':
      return `Blocking ${copy.name}.`;
    case 'blocked':
      return `${copy.name} is blocked.`;
    case 'blockNotDone':
      return `${copy.name} may not be blocked.`;
    case 'unblockLabel':
      return `Unblock ${copy.name}`;
    case 'unblocking':
      return `Unblocking ${copy.name}.`;
    case 'unblocked':
      return `${copy.name} is no longer blocked.`;
    case 'unblockNotDone':
      return `${copy.name} may still be blocked.`;
    case 'privacyTitle':
      return 'Your data';
    case 'privacyHome':
      return 'Your home is kept as a town. The exact place you picked is not kept.';
    case 'privacyWhoSeesYou':
      return 'The people you write with can read your name and your town. They cannot read when you joined, when you were last here or whether you read a letter.';
    case 'privacyInTheAir':
      return 'While a letter is in the air, of the people who use the app only you can read it if you wrote it. Once it lands, so can the person it was for. Letters that arrive are kept until one of you deletes their account.';
    case 'privacyNotEncrypted':
      return 'Letters are not end-to-end encrypted. Whoever runs the app’s database could read them.';
    case 'privacyLost':
      return 'When a bird is lost, the text of its letter is deleted. The person it was for is not told that there was one.';
    case 'privacyFlights':
      return 'For each letter the app keeps the two towns and the times. You can read them, and once it lands so can the person it was for.';
    case 'privacyRest':
      return 'The app also keeps your birds, your invites, the people you have blocked and what it needs to reach your phone. Of the people who use the app, only you can read it.';
    case 'privacyLeaving':
      return 'If you delete your account, all of this is deleted. The letters you exchanged are deleted for the other person too.';
  }
}
