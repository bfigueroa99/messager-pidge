import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/**
 * Whether the system asks for less motion, followed live (M5-04). The answer
 * comes back asynchronously; until it does this says yes, so nobody who asked
 * for less motion is shown any while we find out.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    let mounted = true;
    // A change heard before the first answer is the newer of the two.
    let heardChange = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (!enabled && mounted && !heardChange) setReduced(false);
    });
    // React Native types this as always returning a subscription; on the web,
    // a browser without `matchMedia` gets `undefined`.
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      heardChange = true;
      setReduced(enabled);
    }) as { remove(): void } | undefined;
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

  return reduced;
}
