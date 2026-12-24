const LABELS = { pending: "Waiting", up: "Up", down: "Down", paused: "Paused" };

export function Status({ status, isPaused }) {
  const shown = isPaused ? "paused" : status;
  return <span className={`status status-${shown}`}>{LABELS[shown]}</span>;
}
