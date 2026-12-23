import type { BlockingAnswer } from './blocking';

/** Reads who can be blocked and who is, and changes it (`public.blocks`, M2-07). */
export interface BlockingDeps {
  read(): Promise<BlockingAnswer>;
  /** Both reject when nothing is known to have changed. Asking again is safe, so the
   * real ones (M1-11) take "already blocked" and "not blocked" for done. */
  block(userId: string): Promise<void>;
  unblock(userId: string): Promise<void>;
}

const notWired = () => Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));

/**
 * No Supabase client is wired into the mobile app (M1-11, blocked on Q-002), so
 * everything rejects: somebody told that a person is blocked, when they are not,
 * would count on a protection they do not have.
 */
export const realBlockingDeps: BlockingDeps = { read: notWired, block: notWired, unblock: notWired };
