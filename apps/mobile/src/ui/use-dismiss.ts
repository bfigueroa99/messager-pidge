import { useEffect, useRef } from 'react';
import { BackHandler, Platform } from 'react-native';

/**
 * While `open`, the platform's own way of backing out calls `onDismiss`
 * (`[M5-06]`): Escape in a browser, the system back button on Android. iOS has
 * no equivalent to listen for; VoiceOver's two-finger scrub is a prop of the
 * view itself (`onAccessibilityEscape`).
 */
export function useDismiss(open: boolean, onDismiss: () => void): void {
  // Read through a ref so a fresh closure every render does not subscribe again.
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!open) return undefined;
    if (Platform.OS === 'web') {
      const onKeyDown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') onDismissRef.current();
      };
      document.addEventListener('keydown', onKeyDown);
      return () => document.removeEventListener('keydown', onKeyDown);
    }
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onDismissRef.current();
      return true;
    });
    return () => subscription.remove();
  }, [open]);
}
