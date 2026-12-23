import { useCallback, useMemo } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { G, Rect } from 'react-native-svg';
import { atlasViewport, projectAtlas, type AtlasRoute, type ProjectedPoint } from '@pidge/flight-sim';

import { toAtlasEntries } from '../../data/atlas';
import type { AtlasDeps } from '../../data/atlas-deps';
import type { City } from '../../data/cities';
import { useLoad } from '../../data/use-load';
import { t } from '../copy/strings';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';
import { COLORS, SPACING } from '../theme/tokens';
import { Unreachable } from '../Unreachable';
import { END_SIZE, renderPolylines } from './FlightMap';

/** How much of the chart is left empty at each edge. */
const PADDING_RATIO = 0.08;

export interface AtlasScreenProps {
  readonly deps: AtlasDeps;
  readonly cities: readonly City[];
  readonly offsetMinutesAt: (epochMs: number) => number;
}

/**
 * `[M6-06]` The Atlas (PRODUCT.md §7): every route your birds have flown, on one
 * chart, and the same routes in words. The chart always shows all of them and does
 * not zoom, so nobody is brought near a street (INV-7).
 */
export function AtlasScreen({ deps, cities, offsetMinutesAt }: AtlasScreenProps) {
  const load = useLoad(
    useCallback(
      () => deps.list().then((rows) => toAtlasEntries(rows, cities, offsetMinutesAt)),
      [deps, cities, offsetMinutesAt],
    ),
  );
  const entries = load.state === 'ready' ? load.value : null;
  const routes = useMemo(() => entries?.map((entry) => entry.route) ?? [], [entries]);

  return (
    <ScrollView style={sharedStyles.screen} testID="atlas-screen">
      <ScreenTitle>{t({ key: 'atlasTitle' })}</ScreenTitle>
      {load.state === 'offline' && <Unreachable />}
      {entries?.length === 0 && <Text style={sharedStyles.line}>{t({ key: 'atlasEmpty' })}</Text>}
      {routes.length > 0 && <AtlasChart routes={routes} />}
      {entries?.map(({ id, originName, destinationName, timesFlown, lastFlownOn }) => (
        <Text key={id} style={sharedStyles.line}>
          {t({ key: 'atlasRoute', originName, destinationName, timesFlown, lastFlownOn })}
        </Text>
      ))}
    </ScrollView>
  );
}

function AtlasChart({ routes }: { readonly routes: readonly AtlasRoute[] }) {
  const window = useWindowDimensions();
  const { width, height } = atlasViewport(window, SPACING.md);
  const drawn = useMemo(() => projectAtlas(routes, { width, height }, PADDING_RATIO), [routes, width, height]);

  return (
    <View style={styles.chart} accessible accessibilityRole="image" accessibilityLabel={t({ key: 'atlasChart' })}>
      <Svg width={width} height={height}>
        <Rect x={0} y={0} width={width} height={height} fill={COLORS.chartWater} />
        {drawn.map((segments, index) => (
          <G key={index} testID="atlas-route">
            {renderPolylines(segments, 'route')}
            {/* A route too short to be a line on this chart is still two towns. */}
            {renderEnd(segments[0]![0]!, 'origin')}
            {renderEnd(segments.at(-1)!.at(-1)!, 'destination')}
          </G>
        ))}
      </Svg>
    </View>
  );
}

function renderEnd({ x, y }: ProjectedPoint, key: string) {
  return <Rect key={key} x={x - END_SIZE / 2} y={y - END_SIZE / 2} width={END_SIZE} height={END_SIZE} fill={COLORS.ink} />;
}

const styles = StyleSheet.create({
  chart: {
    marginBottom: SPACING.md,
  },
});
