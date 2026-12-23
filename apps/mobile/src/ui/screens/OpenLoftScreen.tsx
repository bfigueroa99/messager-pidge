import { hasLoftFaults, loftFaults, tidyLoft, type LoftForm } from '@pidge/flight-sim';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View, type TextInputProps } from 'react-native';

import type { OpenLoftDeps } from '../../data/open-loft-deps';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { moveFocus } from '../move-focus';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';

export interface OpenLoftScreenProps {
  readonly deps: OpenLoftDeps;
  /** The loft is open and has no town yet. */
  readonly onOpened: () => void;
}

interface Field {
  readonly label: string;
  readonly value: string;
  readonly fault: string | null;
  readonly write: (text: string) => void;
  readonly keyboard?: Pick<TextInputProps, 'autoCapitalize' | 'autoComplete' | 'autoCorrect'>;
}

/**
 * `[M6-02]` The one way in: a handle, a name, and three birds (PRODUCT.md §7). What
 * `open_loft` would refuse is said beside its field, and nothing is asked until
 * there is nothing to say. What was written stays whatever happens. A bird is a
 * name: nothing is suggested, drawn or described (§8).
 */
export function OpenLoftScreen({ deps, onOpened }: OpenLoftScreenProps) {
  const [form, setForm] = useState<LoftForm>({ handle: '', displayName: '', birdNames: ['', '', ''] });
  // Nobody is told off before they have finished: from the first press on.
  const [checked, setChecked] = useState(false);
  const [takenHandle, setTakenHandle] = useState<string | null>(null);
  const [notice, setNotice] = useState<'offline' | 'alreadyOpen' | null>(null);
  const [busy, setBusy] = useState(false);
  // Synchronous, so that two taps in one pass ask once.
  const asked = useRef(false);

  const inputs = useRef<(TextInput | null)[]>([]);
  // A new object for every press, so that a second one leads there again.
  const [leadTo, setLeadTo] = useState<{ readonly field: number } | null>(null);
  useEffect(() => {
    if (leadTo !== null) moveFocus(inputs.current[leadTo.field] ?? null);
  }, [leadTo]);

  const loft = tidyLoft(form);
  const faults = loftFaults(loft);

  const handleFault = (): string | null => {
    if (loft.handle === takenHandle) return t({ key: 'openLoftHandleTaken' });
    return checked && faults.handle ? t({ key: 'openLoftHandleRule' }) : null;
  };
  const birdFault = (i: number): string | null => {
    const fault = faults.birdNames[i];
    if (!checked || !fault) return null;
    return t({ key: fault === 'twice' ? 'openLoftBirdTwice' : 'openLoftBirdRule' });
  };

  const fields: readonly Field[] = [
    {
      label: t({ key: 'openLoftHandle' }),
      value: form.handle,
      fault: handleFault(),
      write: (handle) => setForm((now) => ({ ...now, handle })),
      keyboard: { autoCapitalize: 'none', autoComplete: 'username-new', autoCorrect: false },
    },
    {
      label: t({ key: 'openLoftName' }),
      value: form.displayName,
      fault: checked && faults.displayName ? t({ key: 'openLoftNameRule' }) : null,
      write: (displayName) => setForm((now) => ({ ...now, displayName })),
      keyboard: { autoCapitalize: 'words', autoComplete: 'name', autoCorrect: false },
    },
    ...([0, 1, 2] as const).map((i) => ({
      label: t({ key: 'openLoftBird', place: i }),
      value: form.birdNames[i],
      fault: birdFault(i),
      write: (name: string) =>
        setForm((now) => {
          const [first, second, third] = now.birdNames;
          return { ...now, birdNames: [i === 0 ? name : first, i === 1 ? name : second, i === 2 ? name : third] };
        }),
      keyboard: { autoCapitalize: 'words', autoComplete: 'off', autoCorrect: false } as const,
    })),
  ];

  const open = () => {
    if (asked.current) return;
    setNotice(null);
    setChecked(true);
    if (hasLoftFaults(faults)) {
      const wrong = [faults.handle, faults.displayName, ...faults.birdNames.map((fault) => fault !== null)];
      setLeadTo({ field: wrong.indexOf(true) });
      return;
    }
    asked.current = true;
    setBusy(true);
    deps
      .openLoft(loft)
      .then((result) => {
        if (result === 'opened') onOpened();
        else if (result === 'alreadyOpen') setNotice('alreadyOpen');
        else {
          setTakenHandle(loft.handle);
          setLeadTo({ field: 0 });
        }
      })
      .catch(() => setNotice('offline'))
      .finally(() => {
        asked.current = false;
        setBusy(false);
      });
  };

  return (
    <ScrollView
      style={sharedStyles.screen}
      testID="open-loft-screen"
      // Five fields and a keyboard: the button under them is pressed once, not twice.
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <ScreenTitle>{t({ key: 'openLoftTitle' })}</ScreenTitle>
      <Text style={sharedStyles.line}>{t({ key: 'openLoftNote' })}</Text>
      {fields.map(({ label, value, fault, write, keyboard }, i) => (
        <View key={label}>
          <Text style={sharedStyles.line} aria-hidden>
            {label}
          </Text>
          <TextInput
            ref={(input) => {
              inputs.current[i] = input;
            }}
            value={value}
            onChangeText={write}
            // The fault is part of the name, so it is read where the reader is led.
            accessibilityLabel={fault === null ? label : `${label}. ${fault}`}
            editable={!busy}
            style={sharedStyles.input}
            {...keyboard}
          />
          {fault !== null && (
            <Text style={sharedStyles.error} aria-hidden>
              {fault}
            </Text>
          )}
        </View>
      ))}
      <Pressable accessibilityRole="button" onPress={open} disabled={busy} style={sharedStyles.button}>
        <Text style={sharedStyles.buttonLabel}>{t({ key: 'openLoftLabel' })}</Text>
      </Pressable>
      {notice !== null && (
        <View {...ALERT}>
          <Text style={sharedStyles.line}>{t({ key: notice === 'offline' ? 'offline' : 'openLoftAlready' })}</Text>
          {notice === 'offline' && <Text style={sharedStyles.line}>{t({ key: 'checkConnection' })}</Text>}
        </View>
      )}
      {notice === 'alreadyOpen' && (
        <Pressable accessibilityRole="button" onPress={onOpened} style={sharedStyles.button}>
          <Text style={sharedStyles.buttonLabel}>{t({ key: 'loftPickerTitle' })}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}
