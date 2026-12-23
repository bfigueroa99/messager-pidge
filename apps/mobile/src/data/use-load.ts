import { useContext, useEffect, useRef, useState } from 'react';

import { ComeBackContext } from './come-back';

/** What a screen knows of something it asked the loft for. */
export type Load<T> =
  | { readonly state: 'loading' }
  | { readonly state: 'offline' }
  | { readonly state: 'ready'; readonly value: T };

/**
 * Ask on arrival, when the page is come back to (M0-46), and whenever `load` is
 * another function — so give it one that `useCallback` keeps.
 *
 * What came back before stays until there is something newer: a question that is put
 * again and not answered takes nothing off the screen. Another `load` is another
 * question, and starts with nothing.
 *
 * Put the mapping of the answer inside `load`: a row that cannot be read then
 * says the loft cannot be reached, never a screen that loads forever.
 */
export function useLoad<T>(load: () => Promise<T>): Load<T> {
  const [result, setResult] = useState<Load<T>>({ state: 'loading' });
  const onComeBack = useContext(ComeBackContext);
  const askedLast = useRef(load);

  useEffect(() => {
    let live = true;
    // Two answers can arrive in another order than they were asked for.
    let asked = 0;
    let shown = 0;
    if (askedLast.current !== load) setResult({ state: 'loading' });
    askedLast.current = load;
    const ask = (): void => {
      asked += 1;
      const number = asked;
      load().then(
        (value) => {
          if (!live || number < shown) return;
          shown = number;
          setResult({ state: 'ready', value });
        },
        () => {
          if (live) setResult((now) => (now.state === 'ready' ? now : { state: 'offline' }));
        },
      );
    };
    ask();
    const stop = onComeBack(ask);
    return () => {
      live = false;
      stop();
    };
  }, [load, onComeBack]);

  return result;
}
