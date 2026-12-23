import { useCallback } from 'react';
import { Text, View } from 'react-native';

import { toLetters } from '../../data/letters';
import type { LettersDeps } from '../../data/letters-deps';
import { useLoad } from '../../data/use-load';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { sharedStyles } from '../theme/styles';
import { ArrivalScene } from './ArrivalScene';

export interface LetterScreenProps {
  readonly deps: LettersDeps;
  readonly flightId: string;
  readonly offsetMinutesAt: (epochMs: number) => number;
}

/** `[M4-03]` One letter, found again. An address that is not one of the caller's
 * letters says the same whatever the reason: still in the air, lost, somebody
 * else's or never there. */
export function LetterScreen({ deps, flightId, offsetMinutesAt }: LetterScreenProps) {
  const load = useLoad(
    useCallback(
      () => deps.list().then((rows) => toLetters(rows, offsetMinutesAt).find(({ id }) => id === flightId)),
      [deps, flightId, offsetMinutesAt],
    ),
  );

  if (load.state === 'ready' && load.value !== undefined) {
    return <ArrivalScene senderName={load.value.senderName} body={load.value.body} />;
  }

  return (
    <View style={sharedStyles.screen} testID="letter-screen">
      {load.state === 'offline' && (
        <Text {...ALERT} style={sharedStyles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && <Text style={sharedStyles.line}>{t({ key: 'letterNotHere' })}</Text>}
    </View>
  );
}
