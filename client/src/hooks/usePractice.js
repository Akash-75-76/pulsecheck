import { useState } from "react";
import { checkNow, setDemoHealth } from "../api/monitors.js";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// "Break it" and "Fix it": change the practice API, then run real checks on it.
export function usePractice(monitorId, refresh) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function run(steps) {
    setBusy(true);
    try {
      await steps();
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  }

  const breakIt = () =>
    run(async () => {
      await setDemoHealth(monitorId, false);
      setMessage("The practice API now answers with an error. Checking it…");
      await checkNow(monitorId);
      setMessage("First check failed. One failure can be bad luck, so there's no alarm yet.");
      await refresh();
      await wait(3500);
      const second = await checkNow(monitorId);
      setMessage(
        second.incident === "open"
          ? "Second failure in a row. PulseCheck opened an incident."
          : "The practice API is down and the incident is open."
      );
      await refresh();
    });

  const fixIt = () =>
    run(async () => {
      await setDemoHealth(monitorId, true);
      setMessage("The practice API works again. Checking it…");
      await checkNow(monitorId);
      setMessage("Up again, and the incident is closed. Open the monitor to write down the cause.");
      await refresh();
    });

  return { busy, message, breakIt, fixIt };
}
