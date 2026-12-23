import { buildInviteLink, parseInviteLink } from './invite-link';

const TOKEN = '0123456789abcdef'.repeat(4);

describe('invite links', () => {
  it('[M3-06] a link built from a token parses back to the same token', () => {
    const link = buildInviteLink('loft', TOKEN);
    expect(link).toBe(`loft://invite/${TOKEN}`);
    expect(parseInviteLink('loft', link)).toBe(TOKEN);
  });

  it('[M3-06] a pasted link with stray whitespace or upper-case hex still parses', () => {
    expect(parseInviteLink('loft', `  loft://invite/${TOKEN}\n`)).toBe(TOKEN);
    expect(parseInviteLink('loft', `loft://invite/${TOKEN.toUpperCase()}`)).toBe(TOKEN);
    expect(parseInviteLink('loft', `LOFT://invite/${TOKEN}`)).toBe(TOKEN);
  });

  it('[M3-06] a malformed or foreign link is refused', () => {
    for (const bad of [
      '',
      TOKEN,
      `loft://invite/${TOKEN.slice(1)}`,
      `loft://invite/${TOKEN}0`,
      `loft://invite/${'g'.repeat(64)}`,
      `loft://invite/${TOKEN}/extra`,
      `loft://invite/${TOKEN}?x=1`,
      `loft://invites/${TOKEN}`,
      `other://invite/${TOKEN}`,
      `https://example.com/invite/${TOKEN}`,
      `loft://invite/`,
      `loft:/invite/${TOKEN}`,
    ]) {
      expect(parseInviteLink('loft', bad)).toBeNull();
    }
  });

  it('[M3-06] a token that is not one is never built into a link', () => {
    expect(() => buildInviteLink('loft', 'abc')).toThrow(RangeError);
    expect(() => buildInviteLink('loft', TOKEN.toUpperCase())).toThrow(RangeError);
    expect(() => buildInviteLink('Loft App', TOKEN)).toThrow(RangeError);
  });
});
