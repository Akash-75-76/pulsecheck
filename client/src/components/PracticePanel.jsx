import { usePractice } from "../hooks/usePractice.js";

export function PracticePanel({ monitorId, healthy, refresh }) {
  const { busy, message, breakIt, fixIt } = usePractice(monitorId, refresh);

  return (
    <section className="practice" aria-label="Practice API">
      <div>
        <h2>{healthy ? "Break the practice API" : "The practice API is broken"}</h2>
        <p role="status">
          {message ||
            (healthy
              ? "It's a real address on this server, and only you can switch it off. See how PulseCheck reacts."
              : "It answers every check with an error until you fix it.")}
        </p>
      </div>
      <button
        className={`button ${healthy ? "button-danger" : "button-main"}`}
        onClick={healthy ? breakIt : fixIt}
        disabled={busy}
      >
        {busy ? "Checking…" : healthy ? "Break it" : "Fix it"}
      </button>
    </section>
  );
}
