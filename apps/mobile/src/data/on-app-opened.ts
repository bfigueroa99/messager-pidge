import { AppState } from 'react-native';

/** Calls `opened` each time the app is come back to from another, until what it returns
 * is called. Not when it starts: whoever listens is there already. */
export function onAppOpened(opened: () => void): () => void {
  const listening = AppState.addEventListener('change', (state) => {
    if (state === 'active') opened();
    // React Native types this as always returning a subscription; on the web, a
    // browser that cannot tell gets `undefined`.
  }) as { remove(): void } | undefined;
  return () => listening?.remove();
}
