/** Why a release did not go through, as far as the app can honestly tell. */
export type ReleaseFailureReason = 'notReached' | 'refused';

/**
 * What `ComposeDeps.release` rejects with when it knows which it was
 * (`[M5-05]`). `notReached`: the request never left this device, or the loft
 * said that no bird had left (M0-43). `refused`: the loft answered, and its answer was no.
 *
 * Anything else a release rejects with means nobody knows: the request went
 * out and no answer came back, so the bird may be in the air. The real deps
 * (`M1-11`) must not dress that case up as either of these.
 */
export class ReleaseFailure extends Error {
  constructor(
    readonly reason: ReleaseFailureReason,
    message: string,
  ) {
    super(message);
    this.name = 'ReleaseFailure';
  }
}
