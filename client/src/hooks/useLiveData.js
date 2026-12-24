import { useCallback, useEffect, useRef, useState } from "react";

const REFRESH_MS = 10_000;

// Loads data, then keeps it fresh while the tab is visible. A failed refresh
// leaves the last good data on the screen.
export function useLiveData(load) {
  const [state, setState] = useState({ data: null, error: "" });
  const latest = useRef(0);

  const refresh = useCallback(async () => {
    latest.current += 1;
    const mine = latest.current;
    try {
      const data = await load();
      // A slower, older answer must not overwrite a newer one.
      if (mine === latest.current) setState({ data, error: "" });
    } catch (err) {
      if (mine === latest.current) setState((old) => ({ ...old, error: err.message }));
    }
  }, [load]);

  useEffect(() => {
    setState({ data: null, error: "" });
    refresh();
    const refreshIfVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    const timer = setInterval(refreshIfVisible, REFRESH_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      latest.current += 1;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [refresh]);

  return { ...state, refresh };
}
