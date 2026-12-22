import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';

import { toLoftView, type LoftView } from '../../data/loft';
import type { LoftDeps } from '../../data/loft-deps';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { COLORS, SPACING } from '../theme/tokens';
import { FONT_FAMILIES, FONT_SIZES } from '../theme/typography';
import { sharedStyles } from '../theme/styles';

export interface LoftScreenProps {
  readonly deps: LoftDeps;
  readonly now: () => number;
  readonly offsetMinutesAt: (epochMs: number) => number;
}

type Load = { readonly state: 'loading' } | { readonly state: 'offline' } | { readonly state: 'ready'; readonly view: LoftView };

/**
 * `[M3-04]` The loft (PRODUCT.md §7): each bird by name, home or due back, and
 * §5's "The loft is empty. Sparrow is due home at 6:20 AM." when none is home.
 * Who is home and every time come from `toLoftView`; this only draws. No
 * counts, progress bars or percentages (§6).
 */
export function LoftScreen({ deps, now, offsetMinutesAt }: LoftScreenProps) {
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  useEffect(() => {
    let live = true;
    // A row the engine refuses (a malformed time) reads as unreachable too,
    // never as a loading screen that never ends: the catch is after the then.
    deps
      .list()
      .then((rows) => {
        const view = toLoftView(rows, now(), offsetMinutesAt);
        if (live) setLoad({ state: 'ready', view });
      })
      .catch(() => {
        if (live) setLoad({ state: 'offline' });
      });
    return () => {
      live = false;
    };
  }, [deps, now, offsetMinutesAt]);

  return (
    <ScrollView style={sharedStyles.screen} testID="loft-screen">
      <Text style={styles.title}>{t({ key: 'loftTitle' })}</Text>
      {load.state === 'offline' && (
        <Text {...ALERT} style={styles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && load.view.empty?.state === 'due' && (
        <Text style={styles.line}>{t({ key: 'loftEmpty', birdName: load.view.empty.name, dueAt: load.view.empty.dueAt })}</Text>
      )}
      {load.state === 'ready' && load.view.empty?.state === 'none' && (
        <Text style={styles.line}>{t({ key: 'loftEmptyNoneDue' })}</Text>
      )}
      {load.state === 'ready' &&
        load.view.birds
          // When the loft is empty its line already names the bird due first;
          // that bird's own line would say the same sentence again.
          .filter((bird) => !(load.view.empty?.state === 'due' && bird.id === load.view.empty.id))
          .map((bird) => (
          <Text key={bird.id} style={styles.line}>
            {bird.state === 'home'
              ? t({ key: 'loftBirdHome', birdName: bird.name })
              : t({ key: 'loftBirdAway', birdName: bird.name, dueAt: bird.dueAt })}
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
