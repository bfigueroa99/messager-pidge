import { buildInviteLink, parseInviteLink } from '@pidge/flight-sim';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import type { InviteDeps } from '../../data/invite-deps';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { COLORS, SPACING, TOUCH_TARGET } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES } from '../theme/typography';
import { sharedStyles } from '../theme/styles';

export interface InviteScreenProps {
  readonly deps: InviteDeps;
  /** The app's URL scheme (its slug; Q-001 may rename it). */
  readonly scheme: string;
  /** A link the app was opened with, to accept. */
  readonly initialLink?: string;
  readonly onJoined: (conversationId: string) => void;
}

type Notice = 'offline' | 'notALink' | 'cannotBeUsed' | null;

/**
 * `[M3-06]` Make your invite link, or accept someone's (PRODUCT.md §8:
 * invite-link only — no search, no directory, no contacts). The link format
 * is the engine's (`buildInviteLink` / `parseInviteLink`); a malformed link
 * is refused before anything is sent. Accepting is always a deliberate press,
 * never automatic on opening a link.
 */
export function InviteScreen({ deps, scheme, initialLink = '', onJoined }: InviteScreenProps) {
  const [link, setLink] = useState<string | null>(null);
  const [pasted, setPasted] = useState(initialLink);
  const [notice, setNotice] = useState<Notice>(null);
  const [busy, setBusy] = useState(false);
  // State read from a closure is stale for a second press in the same tick;
  // a ref is not, so one press means one call.
  const inFlight = useRef(false);

  const start = (): boolean => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setBusy(true);
    setNotice(null);
    return true;
  };
  const done = () => {
    inFlight.current = false;
    setBusy(false);
  };

  const make = () => {
    if (!start()) return;
    // A new link replaces the old one; until it exists, show none.
    setLink(null);
    deps
      .create()
      .then((token) => setLink(buildInviteLink(scheme, token)))
      .catch(() => setNotice('offline'))
      .finally(done);
  };

  const accept = () => {
    const token = parseInviteLink(scheme, pasted);
    if (token === null) {
      if (!inFlight.current) setNotice('notALink');
      return;
    }
    if (!start()) return;
    deps
      .redeem(token)
      .then((result) => {
        if (result.state === 'joined') onJoined(result.conversationId);
        else setNotice('cannotBeUsed');
      })
      .catch(() => setNotice('offline'))
      .finally(done);
  };

  const edit = (value: string) => {
    setPasted(value);
    setNotice(null);
  };

  return (
    <ScrollView style={sharedStyles.screen} testID="invite-screen">
      <Text style={styles.title}>{t({ key: 'inviteTitle' })}</Text>
      <Pressable accessibilityRole="button" onPress={make} disabled={busy} style={styles.button}>
        <Text style={styles.line}>{t({ key: 'inviteMakeLabel' })}</Text>
      </Pressable>
      {link !== null && (
        <>
          <Text selectable style={styles.line} testID="invite-link">
            {link}
          </Text>
          <Text style={styles.line}>{t({ key: 'inviteLinkNote' })}</Text>
        </>
      )}
      <TextInput
        value={pasted}
        onChangeText={edit}
        placeholder={t({ key: 'inviteAcceptPlaceholder' })}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.input}
      />
      <Pressable accessibilityRole="button" onPress={accept} disabled={busy} style={styles.button}>
        <Text style={styles.line}>{t({ key: 'inviteAcceptLabel' })}</Text>
      </Pressable>
      {notice !== null && (
        <View {...ALERT}>
          {notice === 'offline' && (
            <>
              <Text style={styles.line}>{t({ key: 'offline' })}</Text>
              <Text style={styles.line}>{t({ key: 'checkConnection' })}</Text>
            </>
          )}
          {notice === 'notALink' && <Text style={styles.line}>{t({ key: 'inviteNotALink' })}</Text>}
          {notice === 'cannotBeUsed' && <Text style={styles.line}>{t({ key: 'inviteCannotBeUsed' })}</Text>}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
    marginBottom: SPACING.md,
  },
  line: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
    marginBottom: SPACING.sm,
  },
  input: {
    color: COLORS.ink,
    fontFamily: FONT_FAMILIES.dispatch,
    fontSize: FONT_SIZES.body,
    borderColor: COLORS.ink,
    borderWidth: 1,
    minHeight: TOUCH_TARGET,
    padding: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  button: {
    minHeight: TOUCH_TARGET,
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
  },
});
