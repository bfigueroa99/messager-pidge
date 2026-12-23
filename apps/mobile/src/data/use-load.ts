import { useEffect, useState } from 'react';

/** What a screen knows of something it asked the loft for, once. */
export type Load<T> =
  | { readonly state: 'loading' }
  | { readonly state: 'offline' }
  | { readonly state: 'ready'; readonly value: T };

/**
 * Ask once on arrival, and again whenever `load` is another function — so give
 * it one that `useCallback` keeps.
 *
 * Put the mapping of the answer inside `load`: a row that cannot be read then
 * says the loft cannot be reached, never a screen that loads forever.
 */
export function useLoad<T>(load: () => Promise<T>): Load<T> {
  const [result, setResult] = useState<Load<T>>({ state: 'loading' });

  useEffect(() => {
    let live = true;
    load().then(
      (value) => {
        if (live) setResult({ state: 'ready', value });
      },
      () => {
        if (live) setResult({ state: 'offline' });
      },
    );
    return () => {
      live = false;
    };
  }, [load]);

  return result;
}
