import { useCallback, useEffect, useRef, useState } from 'react';

export interface AsyncState<T> {
  data: T | undefined;
  error: Error | null;
  loading: boolean;
}

/**
 * Runs an async loader whenever `deps` change and exposes {data, loading, error}.
 * Keeps the previous data visible while refetching to avoid layout flicker and
 * guards against out-of-order responses.
 */
export function useAsync<T>(loader: () => Promise<T>, deps: readonly unknown[]): AsyncState<T> & {
  reload: () => void;
  setData: (updater: T | ((prev: T | undefined) => T)) => void;
} {
  const [state, setState] = useState<AsyncState<T>>({ data: undefined, error: null, loading: true });
  const requestId = useRef(0);
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    const id = ++requestId.current;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    loaderRef
      .current()
      .then((data) => {
        if (id !== requestId.current) return;
        setState({ data, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (id !== requestId.current) return;
        setState({
          data: undefined,
          error: error instanceof Error ? error : new Error(String(error)),
          loading: false,
        });
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);

  const setData = useCallback((updater: T | ((prev: T | undefined) => T)) => {
    setState((prev) => ({
      ...prev,
      data:
        typeof updater === 'function'
          ? (updater as (prev: T | undefined) => T)(prev.data)
          : updater,
    }));
  }, []);

  return { ...state, reload, setData };
}
