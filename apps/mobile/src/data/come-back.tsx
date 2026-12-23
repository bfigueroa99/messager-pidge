import { createContext, useMemo, type ReactElement } from 'react';
import { AppState } from 'react-native';

/** Calls `ask` each time the page is come back to, until what it returns is called. */
type OnComeBack = (ask: () => void) => () => void;

const NEVER: OnComeBack = () => () => undefined;

/** How a page hears that somebody is back at it. Without a stack around it, never. */
export const ComeBackContext = createContext<OnComeBack>(NEVER);

interface PageLayoutProps {
  readonly children: ReactElement;
  readonly navigation: {
    isFocused(): boolean;
    addListener(event: 'focus' | 'blur', listener: () => void): () => void;
  };
}

/**
 * `[M0-46]` Around every page of the stack, which keeps the ones underneath as they
 * were: a page is come back to when the one over it goes, and when the app itself is
 * opened again on it.
 */
function ComeBack({ children, navigation }: PageLayoutProps): ReactElement {
  const onComeBack = useMemo<OnComeBack>(
    () => (ask) => {
      // Opening a page is no return to it, and it has asked by then.
      let left = false;
      const unsubscribe = [
        navigation.addListener('blur', () => {
          left = true;
        }),
        navigation.addListener('focus', () => {
          if (left) ask();
          left = false;
        }),
      ];
      const app = AppState.addEventListener('change', (state) => {
        if (state === 'active' && navigation.isFocused()) ask();
        // React Native types this as always returning a subscription; on the web, a
        // browser that cannot tell gets `undefined`.
      }) as { remove(): void } | undefined;
      return () => {
        for (const stop of unsubscribe) stop();
        app?.remove();
      };
    },
    [navigation],
  );
  return <ComeBackContext.Provider value={onComeBack}>{children}</ComeBackContext.Provider>;
}

/** For the stack's `screenLayout`, which it calls as a function: a component given to
 * it directly would leave its hooks to the stack. */
export function pageLayout(props: PageLayoutProps): ReactElement {
  return <ComeBack {...props} />;
}
