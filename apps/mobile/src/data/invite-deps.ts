/** What redeeming an invite can come to, short of the loft being unreachable. */
export type RedeemResult =
  | { readonly state: 'joined'; readonly conversationId: string }
  /** `redeem_invite` said "cannot be used" (spent, own, blocked, unknown). */
  | { readonly state: 'refused' };

/** `create_invite()` and `redeem_invite(token)` (0018, M3-05). */
export interface InviteDeps {
  /** A fresh invite token. Rejects when the loft cannot be reached. */
  create(): Promise<string>;
  /**
   * Rejects only when the loft cannot be reached. `redeem_invite` *raises*
   * "this invite cannot be used" — the real deps (M1-11) must map that error
   * to `{ state: 'refused' }`, not reject, or a spent link reads as offline.
   */
  redeem(token: string): Promise<RedeemResult>;
}

/**
 * No Supabase client is wired into the mobile app (M1-11, blocked on Q-002),
 * so both calls reject: the screen reads "The loft cannot be reached." —
 * never a made-up link that no one could redeem.
 */
export const realInviteDeps: InviteDeps = {
  create() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
  redeem() {
    return Promise.reject(new Error('no Supabase client wired into the mobile app yet — see M1-11'));
  },
};

/** A test double. `redeemed` maps a token to its result; anything else is refused. */
export function createFakeInviteDeps(options: {
  readonly token?: string | Error;
  readonly redeemed?: Readonly<Record<string, RedeemResult>> | Error;
}): InviteDeps & { readonly redeemCalls: string[] } {
  const redeemCalls: string[] = [];
  return {
    redeemCalls,
    create() {
      const t = options.token ?? new Error('no token');
      return t instanceof Error ? Promise.reject(t) : Promise.resolve(t);
    },
    redeem(token) {
      redeemCalls.push(token);
      const r = options.redeemed ?? {};
      if (r instanceof Error) return Promise.reject(r);
      return Promise.resolve(r[token] ?? { state: 'refused' });
    },
  };
}
