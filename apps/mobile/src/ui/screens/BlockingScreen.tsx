import { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { afterChanges, toPeople, type Person } from '../../data/blocking';
import type { BlockingDeps } from '../../data/blocking-deps';
import { useLoad } from '../../data/use-load';
import { ALERT } from '../alert';
import { t, type Copy } from '../copy/strings';
import { moveFocus } from '../move-focus';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';
import { Unreachable } from '../Unreachable';
import { useDismiss } from '../use-dismiss';

export interface BlockingScreenProps {
  readonly deps: BlockingDeps;
}

const NO_CHANGES: ReadonlyMap<string, boolean> = new Map();

/**
 * `[M6-07]` Who can be blocked and who is (PRODUCT.md §9.5), in plain English (§5's
 * exception). A page of its own, so that no slip of a finger on the way to writing to
 * somebody lands on it. Blocking takes a second press; unblocking takes one, because it
 * takes nothing away. Nobody moves from one list to the other until the loft has
 * answered.
 */
export function BlockingScreen({ deps }: BlockingScreenProps) {
  const load = useLoad(useCallback(() => deps.read().then(toPeople), [deps]));
  const [changes, setChanges] = useState(NO_CHANGES);
  const [confirming, setConfirming] = useState<Person | null>(null);
  const [working, setWorking] = useState(false);
  const [said, setSaid] = useState<Copy>({ key: 'blockingWhat' });
  const [notDone, setNotDone] = useState<Copy | null>(null);
  // Synchronous, so that two taps in one pass ask once.
  const asked = useRef(false);
  const statementRef = useRef<View>(null);

  const keep = () => {
    setConfirming(null);
    setSaid({ key: 'blockingWhat' });
  };
  useDismiss(confirming !== null, keep);

  // Whatever changes what is said has taken away the button just pressed.
  const lastSaid = useRef(said);
  useEffect(() => {
    if (lastSaid.current === said) return;
    lastSaid.current = said;
    moveFocus(statementRef.current);
  }, [said]);

  const confirm = (person: Person) => {
    setNotDone(null);
    setConfirming(person);
    setSaid({ key: 'blockConfirm', name: person.name });
  };

  const change = ({ id, name }: Person, block: boolean) => {
    if (asked.current) return;
    asked.current = true;
    setNotDone(null);
    setConfirming(null);
    setWorking(true);
    setSaid({ key: block ? 'blocking' : 'unblocking', name });
    (block ? deps.block(id) : deps.unblock(id))
      .then(
        () => {
          setChanges((before) => new Map(before).set(id, block));
          setSaid({ key: block ? 'blocked' : 'unblocked', name });
        },
        () => {
          setNotDone({ key: block ? 'blockNotDone' : 'unblockNotDone', name });
          setSaid({ key: 'blockingWhat' });
        },
      )
      .finally(() => {
        asked.current = false;
        setWorking(false);
      });
  };

  const people = load.state === 'ready' ? afterChanges(load.value, changes) : [];
  const blocked = people.filter((person) => person.blocked);
  const listed = load.state === 'ready' && confirming === null && !working;

  return (
    <ScrollView style={sharedStyles.screen} testID="blocking-screen">
      <ScreenTitle>{t({ key: 'blockingTitle' })}</ScreenTitle>
      {load.state === 'offline' && <Unreachable />}
      {notDone !== null && (
        <View {...ALERT}>
          <Text style={sharedStyles.error}>{t(notDone)}</Text>
          <Text style={sharedStyles.error}>{t({ key: 'checkConnection' })}</Text>
        </View>
      )}
      <View
        ref={statementRef}
        tabIndex={-1}
        accessible
        onAccessibilityEscape={confirming === null ? undefined : keep}
      >
        <Text style={sharedStyles.line}>{t(said)}</Text>
      </View>
      {confirming !== null && (
        <>
          <Pressable accessibilityRole="button" onPress={keep} style={[sharedStyles.button, sharedStyles.buttonPrimary]}>
            <Text style={[sharedStyles.buttonLabel, sharedStyles.buttonLabelPrimary]}>{t({ key: 'blockKeepLabel' })}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => change(confirming, true)} style={sharedStyles.button}>
            <Text style={sharedStyles.buttonLabel}>{t({ key: 'blockLabel', name: confirming.name })}</Text>
          </Pressable>
        </>
      )}
      {listed && people.length === 0 && <Text style={sharedStyles.line}>{t({ key: 'blockingNobody' })}</Text>}
      {listed &&
        people
          .filter((person) => !person.blocked)
          .map((person) => (
            <Pressable key={person.id} accessibilityRole="button" onPress={() => confirm(person)} style={sharedStyles.button}>
              <Text style={sharedStyles.buttonLabel}>{t({ key: 'blockLabel', name: person.name })}</Text>
            </Pressable>
          ))}
      {listed && blocked.length > 0 && (
        <>
          <Text style={sharedStyles.line}>{t({ key: 'blockedPeople' })}</Text>
          {blocked.map((person) => (
            <Pressable
              key={person.id}
              accessibilityRole="button"
              onPress={() => change(person, false)}
              style={sharedStyles.button}
            >
              <Text style={sharedStyles.buttonLabel}>{t({ key: 'unblockLabel', name: person.name })}</Text>
            </Pressable>
          ))}
        </>
      )}
    </ScrollView>
  );
}
