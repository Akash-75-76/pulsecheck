import { Link } from "react-router-dom";
import { StatusBadge } from "./StatusBadge.jsx";

export function MonitorListItem({ monitor, onEdit, onTogglePause, onDelete }) {
  const uptimeDisplay =
    monitor.uptimePercent === null || monitor.uptimePercent === undefined
      ? "—"
      : `${monitor.uptimePercent}%`;

  return (
    <li className="monitor-list-item">
      <div className="monitor-info">
        <Link to={`/monitors/${monitor.id}`} className="monitor-name">
          {monitor.name}
        </Link>
        <span className="monitor-url">{monitor.url}</span>
      </div>
      <StatusBadge status={monitor.status} isPaused={monitor.isPaused} />
      <span className="monitor-uptime">{uptimeDisplay} uptime (24h)</span>
      <div className="monitor-actions">
        <button onClick={() => onTogglePause(monitor)}>{monitor.isPaused ? "Resume" : "Pause"}</button>
        <button onClick={() => onEdit(monitor)}>Edit</button>
        <button onClick={() => onDelete(monitor)}>Delete</button>
      </div>
    </li>
  );
}
