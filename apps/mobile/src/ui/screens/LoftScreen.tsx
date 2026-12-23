import { useCallback } from 'react';
import { ScrollView, Text } from 'react-native';

import { toLoftView } from '../../data/loft';
import type { LoftDeps } from '../../data/loft-deps';
import { useLoad } from '../../data/use-load';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';

export interface LoftScreenProps {
  readonly deps: LoftDeps;
  readonly now: () => number;
  readonly offsetMinutesAt: (epochMs: number) => number;
}

/**
 * `[M3-04]` The loft (PRODUCT.md §7): each bird by name, home or due back, and
 * §5's "The loft is empty. Sparrow is due home at 6:20 AM." when none is home.
 * Who is home and every time come from `toLoftView`; this only draws. No
 * counts, progress bars or percentages (§6).
 */
export function LoftScreen({ deps, now, offsetMinutesAt }: LoftScreenProps) {
  const load = useLoad(
    useCallback(
      () => deps.list().then((rows) => toLoftView(rows, now(), offsetMinutesAt)),
      [deps, now, offsetMinutesAt],
    ),
  );

  return (
    <ScrollView style={sharedStyles.screen} testID="loft-screen">
      <ScreenTitle>{t({ key: 'loftTitle' })}</ScreenTitle>
      {load.state === 'offline' && (
        <Text {...ALERT} style={sharedStyles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && load.value.empty?.state === 'due' && (
        <Text style={sharedStyles.line}>{t({ key: 'loftEmpty', birdName: load.value.empty.name, dueAt: load.value.empty.dueAt })}</Text>
      )}
      {load.state === 'ready' && load.value.empty?.state === 'none' && (
        <Text style={sharedStyles.line}>{t({ key: 'loftEmptyNoneDue' })}</Text>
      )}
      {load.state === 'ready' &&
        load.value.birds
          // When the loft is empty its line already names the bird due first;
          // that bird's own line would say the same sentence again.
          .filter((bird) => !(load.value.empty?.state === 'due' && bird.id === load.value.empty.id))
          .map((bird) => (
          <Text key={bird.id} style={sharedStyles.line}>
            {bird.state === 'home'
              ? t({ key: 'loftBirdHome', birdName: bird.name })
              : t({ key: 'loftBirdAway', birdName: bird.name, dueAt: bird.dueAt })}
          </Text>
        ))}
    </ScrollView>
  );
}
