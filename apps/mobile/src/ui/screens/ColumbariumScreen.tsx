import { useCallback } from 'react';
import { ScrollView, Text } from 'react-native';

import type { City } from '../../data/cities';
import { toColumbariumEntry } from '../../data/columbarium';
import type { ColumbariumDeps } from '../../data/columbarium-deps';
import { useLoad } from '../../data/use-load';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';

export interface ColumbariumScreenProps {
  readonly deps: ColumbariumDeps;
  readonly cities: readonly City[];
  readonly unit?: 'imperial' | 'metric';
}

/**
 * `[M2-04]` The Columbarium (PRODUCT.md §7): a quiet list of every bird you
 * have lost. One line per bird, in the order the database returns them — no
 * sorting, counts or badges (the item's Do NOT). Every word comes from
 * `toColumbariumEntry` and the copy catalogue; this component only draws, so
 * it cannot render a note even if a row carried one.
 */
export function ColumbariumScreen({ deps, cities, unit = 'imperial' }: ColumbariumScreenProps) {
  const load = useLoad(
    useCallback(
      () => deps.list().then((rows) => rows.map((row) => toColumbariumEntry(row, cities, unit))),
      [deps, cities, unit],
    ),
  );

  return (
    <ScrollView style={sharedStyles.screen} testID="columbarium-screen">
      <ScreenTitle>{t({ key: 'columbariumTitle' })}</ScreenTitle>
      {load.state === 'offline' && (
        <Text {...ALERT} style={sharedStyles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && load.value.length === 0 && (
        <Text style={sharedStyles.line}>{t({ key: 'columbariumEmpty' })}</Text>
      )}
      {load.state === 'ready' &&
        load.value.map((entry) => (
          <Text key={entry.id} style={sharedStyles.line}>
            {t({ key: 'columbariumEntry', birdName: entry.birdName, years: entry.years, distance: entry.distance, place: entry.place })}
          </Text>
        ))}
    </ScrollView>
  );
}
