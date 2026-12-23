import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import type { DeleteAccountDeps } from '../../data/delete-account-deps';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { moveFocus } from '../move-focus';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';
import { useDismiss } from '../use-dismiss';

export interface DeleteAccountScreenProps {
  readonly deps: DeleteAccountDeps;
}

type Phase = 'reading' | 'confirming' | 'deleting' | 'deleted';

/**
 * `[M0-37]` Leaving, in plain English (PRODUCT.md §5's exception): what goes,
 * before anything is pressed, and a second press to mean it. Built as the
 * release confirmation is (`[M5-06]`): keeping the account comes first and is
 * the filled button, and Escape or the system's back returns to it.
 */
export function DeleteAccountScreen({ deps }: DeleteAccountScreenProps) {
  const [phase, setPhase] = useState<Phase>('reading');
  const [failed, setFailed] = useState(false);
  // Synchronous, so that two taps in one pass ask once.
  const asked = useRef(false);
  const statementRef = useRef<View>(null);

  const keep = () => setPhase('reading');
  useDismiss(phase === 'confirming', keep);

  // Every phase takes away the button just pressed, and the focus with it.
  const lastPhase = useRef(phase);
  useEffect(() => {
    if (lastPhase.current === phase) return;
    lastPhase.current = phase;
    moveFocus(statementRef.current);
  }, [phase]);

  const confirm = () => {
    setFailed(false);
    setPhase('confirming');
  };

  const erase = () => {
    if (asked.current) return;
    asked.current = true;
    setPhase('deleting');
    deps
      .deleteAccount()
      .then(
        () => setPhase('deleted'),
        () => {
          setFailed(true);
          setPhase('reading');
        },
      )
      .finally(() => {
        asked.current = false;
      });
  };

  const statement = {
    reading: 'deleteAccountWhatGoes',
    confirming: 'deleteAccountConfirm',
    deleting: 'deleteAccountDeleting',
    deleted: 'deleteAccountDone',
  } as const;

  return (
    <ScrollView style={sharedStyles.screen} testID="delete-account-screen">
      <ScreenTitle>{t({ key: 'deleteAccountTitle' })}</ScreenTitle>
      {failed && (
        <View {...ALERT}>
          <Text style={sharedStyles.error}>{t({ key: 'deleteAccountNotDone' })}</Text>
          <Text style={sharedStyles.error}>{t({ key: 'checkConnection' })}</Text>
        </View>
      )}
      <View
        ref={statementRef}
        tabIndex={-1}
        accessible
        onAccessibilityEscape={phase === 'confirming' ? keep : undefined}
      >
        <Text style={sharedStyles.line}>{t({ key: statement[phase] })}</Text>
      </View>
      {phase === 'reading' && (
        <Pressable accessibilityRole="button" onPress={confirm} style={sharedStyles.button}>
          <Text style={sharedStyles.buttonLabel}>{t({ key: 'deleteAccountLabel' })}</Text>
        </Pressable>
      )}
      {phase === 'confirming' && (
        <>
          <Pressable accessibilityRole="button" onPress={keep} style={[sharedStyles.button, sharedStyles.buttonPrimary]}>
            <Text style={[sharedStyles.buttonLabel, sharedStyles.buttonLabelPrimary]}>
              {t({ key: 'deleteAccountKeepLabel' })}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={erase} style={[sharedStyles.button, sharedStyles.buttonIrreversible]}>
            <Text style={[sharedStyles.buttonLabel, sharedStyles.buttonLabelIrreversible]}>
              {t({ key: 'deleteAccountLabel' })}
            </Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}
