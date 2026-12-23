import { Text } from 'react-native';

import { ALERT } from './alert';
import { t } from './copy/strings';
import { sharedStyles } from './theme/styles';

/** What a screen that only reads says when the loft gave no answer: §5's line,
 * announced (`[M5-05]`). A screen that was asked to do something says what became
 * of it as well, in words of its own. */
export function Unreachable() {
  return (
    <Text {...ALERT} style={sharedStyles.line}>
      {t({ key: 'offline' })}
    </Text>
  );
}
