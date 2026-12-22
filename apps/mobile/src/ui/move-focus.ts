import { AccessibilityInfo, Platform, type TextInput, type View } from 'react-native';

/**
 * Takes the reader to `target` when what they were on has just gone
 * (`[M5-06]`, WCAG 2.4.3). In a browser that is the keyboard focus; on a phone
 * it is the screen reader's cursor alone, so a text field is pointed at
 * without its keyboard sliding up.
 */
export function moveFocus(target: View | TextInput | null): void {
  if (target === null) return;
  if (Platform.OS === 'web') target.focus();
  else AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
}
