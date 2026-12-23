import type { ReactNode } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';

import { sharedStyles } from './theme/styles';

interface ScreenTitleProps {
  readonly children: ReactNode;
  /** What differs from the title every screen shares. */
  readonly style?: StyleProp<TextStyle>;
  readonly testID?: string;
}

/**
 * What a screen is called. It is a heading, so that somebody moving by headings
 * can find it (`[M0-36]`, WCAG 1.3.1): one to a screen, and always this one.
 */
export function ScreenTitle({ children, style, testID }: ScreenTitleProps) {
  return (
    <Text accessibilityRole="header" style={[sharedStyles.title, style]} testID={testID}>
      {children}
    </Text>
  );
}
