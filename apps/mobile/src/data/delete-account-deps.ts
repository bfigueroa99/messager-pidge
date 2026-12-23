/** `delete_my_account()` (`supabase/migrations/0026_delete_account.sql`). */
export interface DeleteAccountDeps {
  /** Rejects when nothing is known to have been deleted. Asking again is safe:
   * an account that is gone has nothing left to delete. The real one (M1-11)
   * signs the device out as well. */
  deleteAccount(): Promise<void>;
}

/**
 * No Supabase client is wired into the mobile app (M1-11, blocked on Q-002),
 * so this rejects: saying "deleted" with nothing deleted would be a lie about
 * the one thing this screen promises.
 */
export const realDeleteAccountDeps: DeleteAccountDeps = {
  deleteAccount() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
};
