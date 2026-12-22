import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { createFakeInviteDeps } from '../../data/invite-deps';
import { InviteScreen } from './InviteScreen';

const TOKEN = '0123456789abcdef'.repeat(4);
const LINK = `loft://invite/${TOKEN}`;

const paste = (value: string) =>
  fireEvent.change(screen.getByPlaceholderText('Paste an invite link'), { target: { value } });

describe('InviteScreen', () => {
  it('[M3-06] making an invite shows the link and says plainly what it does', async () => {
    render(<InviteScreen deps={createFakeInviteDeps({ token: TOKEN })} scheme="loft" onJoined={() => undefined} />);
    fireEvent.click(screen.getByText('Make an invite link'));
    await waitFor(() => expect(screen.getByText(LINK)).toBeTruthy());
    expect(screen.getByText(/It works once\./)).toBeTruthy();
  });

  it('[M3-06] accepting an invite hands back the conversation it made', async () => {
    const joined: string[] = [];
    const deps = createFakeInviteDeps({ redeemed: { [TOKEN]: { state: 'joined', conversationId: 'conv-1' } } });
    render(<InviteScreen deps={deps} scheme="loft" onJoined={(id) => joined.push(id)} />);
    paste(`  ${LINK}\n`);
    fireEvent.click(screen.getByText('Accept invite'));
    await waitFor(() => expect(joined).toEqual(['conv-1']));
    expect(deps.redeemCalls).toEqual([TOKEN]);
  });

  it('[M3-06] a malformed or foreign link is refused before anything is sent', async () => {
    const deps = createFakeInviteDeps({});
    render(<InviteScreen deps={deps} scheme="loft" onJoined={() => undefined} />);
    paste(`https://example.com/invite/${TOKEN}`);
    fireEvent.click(screen.getByText('Accept invite'));
    await waitFor(() => expect(screen.getByText('That is not an invite link.')).toBeTruthy());
    expect(deps.redeemCalls).toEqual([]);
  });

  it('[M3-06] an invite the loft refuses says only that it cannot be used', async () => {
    render(<InviteScreen deps={createFakeInviteDeps({})} scheme="loft" initialLink={LINK} onJoined={() => undefined} />);
    fireEvent.click(screen.getByText('Accept invite'));
    await waitFor(() => expect(screen.getByText('This invite cannot be used.')).toBeTruthy());
  });

  it('[M3-06] a second press while the first is in the air does nothing', async () => {
    const joined: string[] = [];
    const deps = createFakeInviteDeps({ redeemed: { [TOKEN]: { state: 'joined', conversationId: 'conv-1' } } });
    render(<InviteScreen deps={deps} scheme="loft" initialLink={LINK} onJoined={(id) => joined.push(id)} />);
    fireEvent.click(screen.getByText('Accept invite'));
    fireEvent.click(screen.getByText('Accept invite'));
    await waitFor(() => expect(joined).toEqual(['conv-1']));
    expect(deps.redeemCalls).toEqual([TOKEN]);
    expect(screen.queryByText('This invite cannot be used.')).toBeNull();
  });

  it('[M3-06] a notice clears as soon as the link is edited', async () => {
    render(<InviteScreen deps={createFakeInviteDeps({})} scheme="loft" onJoined={() => undefined} />);
    paste('not a link');
    fireEvent.click(screen.getByText('Accept invite'));
    await waitFor(() => expect(screen.getByText('That is not an invite link.')).toBeTruthy());
    paste(LINK);
    expect(screen.queryByText('That is not an invite link.')).toBeNull();
  });

  it('[M3-06] a link handed to the screen fills it in but never accepts it by itself', async () => {
    const joined: string[] = [];
    const deps = createFakeInviteDeps({ redeemed: { [TOKEN]: { state: 'joined', conversationId: 'conv-1' } } });
    render(<InviteScreen deps={deps} scheme="loft" initialLink={LINK} onJoined={(id) => joined.push(id)} />);
    expect((screen.getByPlaceholderText('Paste an invite link') as HTMLInputElement).value).toBe(LINK);
    await new Promise((r) => setTimeout(r, 10));
    expect(deps.redeemCalls).toEqual([]);
    expect(joined).toEqual([]);
  });

  it('[M3-06] an unreachable loft reads as offline, for making and for accepting', async () => {
    render(
      <InviteScreen
        deps={createFakeInviteDeps({ token: new Error('down'), redeemed: new Error('down') })}
        scheme="loft"
        initialLink={LINK}
        onJoined={() => undefined}
      />,
    );
    fireEvent.click(screen.getByText('Make an invite link'));
    await waitFor(() => expect(screen.getByText('The loft cannot be reached.')).toBeTruthy());
    fireEvent.click(screen.getByText('Accept invite'));
    await waitFor(() => expect(screen.getByText('The loft cannot be reached.')).toBeTruthy());
    expect(screen.queryByText(/loft:\/\/invite/)).toBeNull();
  });

  it('[M5-05] every notice is announced, and an unreachable loft says what to do about it', async () => {
    const deps = createFakeInviteDeps({ token: new Error('down') });
    render(<InviteScreen deps={deps} scheme="loft" onJoined={() => undefined} />);
    fireEvent.click(screen.getByText('Make an invite link'));
    const offline = await screen.findByRole('alert');
    expect(Array.from(offline.children).map((line) => line.textContent)).toEqual([
      'The loft cannot be reached.',
      'Check your connection and try again.',
    ]);

    paste('not a link');
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByText('Accept invite'));
    expect((await screen.findByRole('alert')).textContent).toBe('That is not an invite link.');

    paste(LINK);
    fireEvent.click(screen.getByText('Accept invite'));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('This invite cannot be used.'));
  });
});
