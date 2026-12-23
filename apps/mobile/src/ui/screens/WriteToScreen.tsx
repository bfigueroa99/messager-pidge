import { useCallback, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { toCorrespondents } from '../../data/correspondents';
import type { CorrespondentsDeps } from '../../data/correspondents-deps';
import { useLoad } from '../../data/use-load';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';
import { ComposeScreen, type ComposeDeps, type ComposeReleaseResult } from './ComposeScreen';
import { ReleasedScreen } from './ReleasedScreen';

export interface WriteToScreenProps {
  readonly deps: CorrespondentsDeps;
  readonly composeDeps: ComposeDeps;
  /** Who was chosen, from the address: anybody can write one, so only the id
   * comes that way, and the name and the distance from the loft's own answer.
   * `null` when the address names nobody. */
  readonly to: string | null;
  readonly offsetMinutesAt: (atMs: number) => number;
  readonly onSeeInFlight: () => void;
  readonly onReleasedSeeInFlight: () => void;
  readonly onChooseSomeone: () => void;
}

/** `[M4-02]` Compose, addressed: who it is for and how far, then what came of it. */
export function WriteToScreen({
  deps,
  composeDeps,
  to,
  offsetMinutesAt,
  onSeeInFlight,
  onReleasedSeeInFlight,
  onChooseSomeone,
}: WriteToScreenProps) {
  const [released, setReleased] = useState<ComposeReleaseResult | null>(null);
  const load = useLoad(
    useCallback(() => deps.read().then((answer) => toCorrespondents(answer).people.find(({ id }) => id === to)), [deps, to]),
  );

  if (load.state === 'ready' && load.value !== undefined && load.value.distanceKm !== null) {
    const { name, distanceKm } = load.value;
    if (released !== null) {
      return (
        <ReleasedScreen
          recipientName={name}
          result={released}
          offsetMinutesAt={offsetMinutesAt}
          onSeeInFlight={onReleasedSeeInFlight}
        />
      );
    }
    return (
      <ComposeScreen
        deps={composeDeps}
        recipientName={name}
        distanceKm={distanceKm}
        onReleased={setReleased}
        onSeeInFlight={onSeeInFlight}
      />
    );
  }

  return (
    <View style={sharedStyles.screen} testID="write-to-screen">
      <ScreenTitle>{t({ key: 'composePageTitle' })}</ScreenTitle>
      {load.state === 'offline' && (
        <Text {...ALERT} style={sharedStyles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && (
        <>
          <Text style={sharedStyles.line}>{t({ key: 'writeToNobody' })}</Text>
          <Pressable accessibilityRole="button" onPress={onChooseSomeone} style={sharedStyles.button}>
            <Text style={sharedStyles.buttonLabel}>{t({ key: 'correspondentsTitle' })}</Text>
          </Pressable>
        </>
      )}
    </View>
  );
}
