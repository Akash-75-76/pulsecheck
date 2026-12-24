import { useCallback, useEffect, useRef, useState } from "react";

const REFRESH_MS = 10_000;

// Loads data, then keeps it fresh while the tab is visible. A failed refresh
// leaves the last good data on the screen.
export function useLiveData(load) {
  const [state, setState] = useState({ data: null, error: "" });
  const started = useRef(0);
  const shown = useRef(0);

  const refresh = useCallback(async () => {
    started.current += 1;
    const mine = started.current;
    // A slower, older answer must not overwrite a newer one that is already shown.
    const show = (update) => {
      if (mine <= shown.current) return;
      shown.current = mine;
      setState(update);
    };
    try {
      const data = await load();
      show({ data, error: "" });
    } catch (err) {
      show((old) => ({ ...old, error: err.message }));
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
      // Answers that are still on their way belong to the page we just left.
      shown.current = started.current;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [refresh]);

  return { ...state, refresh };
}
