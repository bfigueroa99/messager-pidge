import type { CorrespondentsAnswer } from './correspondents';
import { notWired } from './not-wired';

/** Reads who the caller can write to, and the caller's own loft. */
export interface CorrespondentsDeps {
  read(): Promise<CorrespondentsAnswer>;
}

/**
 * No Supabase client is wired into the mobile app (M1-11, blocked on Q-002),
 * so every read rejects rather than returning nobody — "nobody to write to"
 * would be a false statement about who somebody knows.
 */
export const realCorrespondentsDeps: CorrespondentsDeps = {
  read() {
    return notWired();
  },
};

/** A test double returning `answer`, or rejecting when it is an Error. */
export function createFakeCorrespondentsDeps(answer: CorrespondentsAnswer | Error): CorrespondentsDeps {
  return {
    read() {
      return answer instanceof Error ? Promise.reject(answer) : Promise.resolve(answer);
    },
  };
}
