import { useCallback, useEffect, useRef, useState } from "react";
import { describeError } from "../live/http";

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: { title: string; message: string; retryable: boolean } | null;
  reload: () => void;
  set: (v: T) => void;
}

/** Loads data for the given deps. A response that arrives after the deps
 *  changed (another creator, experiment, session or mode) is discarded, and
 *  loading always resets, even after an error. */
export function useAsync<T>(
  fn: () => Promise<T>,
  deps: unknown[],
): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<AsyncState<T>["error"]>(null);
  const [nonce, setNonce] = useState(0);
  const run = useRef(0);
  useEffect(() => {
    const id = ++run.current;
    setLoading(true);
    setError(null);
    fn()
      .then((v) => {
        if (id === run.current) setData(v);
      })
      .catch((e) => {
        if (id === run.current) setError(describeError(e));
      })
      .finally(() => {
        if (id === run.current) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);
  // Clear data from a previous key so it never renders under a new one.
  const key = JSON.stringify(deps);
  const lastKey = useRef(key);
  if (lastKey.current !== key) {
    lastKey.current = key;
    if (data !== null) setData(null);
  }
  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, loading, error, reload, set: setData };
}
