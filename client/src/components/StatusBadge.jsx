const STATUS_LABELS = {
  pending: "Pending",
  up: "Up",
  down: "Down",
};

export function StatusBadge({ status, isPaused }) {
  if (isPaused) {
    return <span className="status-badge status-paused">● Paused</span>;
  }

  const label = STATUS_LABELS[status] || status;
  return <span className={`status-badge status-${status}`}>● {label}</span>;
}
