import { useCallback } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';

import { toCorrespondents } from '../../data/correspondents';
import type { CorrespondentsDeps } from '../../data/correspondents-deps';
import { useLoad } from '../../data/use-load';
import { ALERT } from '../alert';
import { t } from '../copy/strings';
import { ScreenTitle } from '../ScreenTitle';
import { sharedStyles } from '../theme/styles';

export interface CorrespondentsScreenProps {
  readonly deps: CorrespondentsDeps;
  readonly onChoose: (userId: string) => void;
  readonly onSetHome: () => void;
  readonly onInvite: () => void;
}

/**
 * `[M4-02]` Who this person can write to, in the order the database gives them:
 * no search, no sorting, nothing about when anybody was last there. Somebody a
 * bird cannot reach is a line that says why, not a button.
 */
export function CorrespondentsScreen({ deps, onChoose, onSetHome, onInvite }: CorrespondentsScreenProps) {
  const load = useLoad(useCallback(() => deps.read().then(toCorrespondents), [deps]));

  return (
    <ScrollView style={sharedStyles.screen} testID="correspondents-screen">
      <ScreenTitle>{t({ key: 'correspondentsTitle' })}</ScreenTitle>
      {load.state === 'offline' && (
        <Text {...ALERT} style={sharedStyles.line}>
          {t({ key: 'offline' })}
        </Text>
      )}
      {load.state === 'ready' && !load.value.hasHome && (
        <>
          <Text style={sharedStyles.line}>{t({ key: 'correspondentsNoHome' })}</Text>
          <Pressable accessibilityRole="button" onPress={onSetHome} style={sharedStyles.button}>
            <Text style={sharedStyles.buttonLabel}>{t({ key: 'loftPickerTitle' })}</Text>
          </Pressable>
        </>
      )}
      {load.state === 'ready' &&
        load.value.people.map(({ id, name, city, hasLoft, distanceKm }) =>
          distanceKm === null ? (
            <Text key={id} style={sharedStyles.line}>
              {hasLoft ? t({ key: 'correspondent', name, city }) : t({ key: 'correspondentNoLoft', name })}
            </Text>
          ) : (
            <Pressable key={id} accessibilityRole="button" onPress={() => onChoose(id)} style={sharedStyles.button}>
              <Text style={sharedStyles.buttonLabel}>{t({ key: 'correspondent', name, city })}</Text>
            </Pressable>
          ),
        )}
      {load.state === 'ready' && load.value.people.length === 0 && (
        <>
          <Text style={sharedStyles.line}>{t({ key: 'correspondentsEmpty' })}</Text>
          <Pressable accessibilityRole="button" onPress={onInvite} style={sharedStyles.button}>
            <Text style={sharedStyles.buttonLabel}>{t({ key: 'inviteTitle' })}</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}
