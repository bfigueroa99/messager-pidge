import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import type { City } from '../../data/cities';
import { toColumbariumEntry, type ColumbariumEntry } from '../../data/columbarium';
import type { ColumbariumDeps } from '../../data/columbarium-deps';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { COLORS, SPACING } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES } from '../theme/typography';
import { sharedStyles } from '../theme/styles';

export interface ColumbariumScreenProps {
  readonly deps: ColumbariumDeps;
  readonly cities: readonly City[];
  readonly unit?: 'imperial' | 'metric';
}

type Load = { readonly state: 'loading' } | { readonly state: 'offline' } | { readonly state: 'ready'; readonly entries: readonly ColumbariumEntry[] };

/**
 * `[M2-04]` The Columbarium (PRODUCT.md §7): a quiet list of every bird you
 * have lost. One line per bird, in the order the database returns them — no
 * sorting, counts or badges (the item's Do NOT). Every word comes from
 * `toColumbariumEntry` and the copy catalogue; this component only draws, so
 * it cannot render a note even if a row carried one.
 */
export function ColumbariumScreen({ deps, cities, unit = 'imperial' }: ColumbariumScreenProps) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  useEffect(() => {
    let live = true;
    deps.list().then(
      (rows) => {
        if (live) setLoad({ state: 'ready', entries: rows.map((row) => toColumbariumEntry(row, cities, unit)) });
      },
      () => {
        if (live) setLoad({ state: 'offline' });
      },
    );
    return () => {
      live = false;
    };
  }, [deps, cities, unit]);

  return (
    <ScrollView style={sharedStyles.screen} testID="columbarium-screen">
      <Text style={styles.title}>{t({ key: 'columbariumTitle' })}</Text>
      {load.state === 'offline' && (
        <Text {...ALERT} style={styles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && load.entries.length === 0 && (
        <Text style={styles.line}>{t({ key: 'columbariumEmpty' })}</Text>
      )}
      {load.state === 'ready' &&
        load.entries.map((entry) => (
          <Text key={entry.id} style={styles.line}>
            {t({ key: 'columbariumEntry', birdName: entry.birdName, years: entry.years, distance: entry.distance, place: entry.place })}
          </Text>
        ))}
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
});
