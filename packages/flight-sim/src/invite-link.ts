/**
 * The invite link (PRODUCT.md §8: invite-link only). A token from
 * `create_invite()` (0018: 64 lower-case hex characters) travels as
 * `<scheme>://invite/<token>`. The scheme is the app's own (its slug, which
 * Q-001 may still rename), so it is a parameter, never written here.
 *
 * Parsing refuses anything that is not exactly that shape — a link is never
 * guessed at or repaired beyond trimming whitespace and lower-casing the hex,
 * because a half-understood link would redeem someone else's invite or none.
 */

const TOKEN = /^[0-9a-f]{64}$/;
const SCHEME = /^[a-z][a-z0-9+.-]*$/;

export function buildInviteLink(scheme: string, token: string): string {
  if (!SCHEME.test(scheme)) throw new RangeError(`buildInviteLink: not a URL scheme: ${scheme}`);
  if (!TOKEN.test(token)) throw new RangeError('buildInviteLink: not an invite token');
  return `${scheme}://invite/${token}`;
}

/** The token in `link`, or null when it is not this app's invite link. */
export function parseInviteLink(scheme: string, link: string): string | null {
  // URL schemes are case-insensitive (RFC 3986 §3.1); so is the hex here.
  const prefix = `${scheme.toLowerCase()}://invite/`;
  const trimmed = link.trim().toLowerCase();
  if (!trimmed.startsWith(prefix)) return null;
  const token = trimmed.slice(prefix.length);
  return TOKEN.test(token) ? token : null;
}
