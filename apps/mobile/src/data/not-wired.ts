/**
 * What every `real…Deps` answers until a Supabase client exists (M1-11, blocked on
 * Q-002): no. Never an empty list or a "done", which would say something false about
 * somebody's birds, letters or account.
 */
export function notWired(): Promise<never> {
  return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
}
