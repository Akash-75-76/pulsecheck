import { useState } from "react";
import { Link } from "react-router-dom";
import { createMonitor } from "../api/monitors.js";
import { getDashboard } from "../api/dashboard.js";
import { Modal } from "../components/Modal.jsx";
import { MonitorForm } from "../components/MonitorForm.jsx";
import { PracticePanel } from "../components/PracticePanel.jsx";
import { Status } from "../components/Status.jsx";
import { Trace } from "../components/Trace.jsx";
import { useLiveData } from "../hooks/useLiveData.js";
import { useNow } from "../hooks/useNow.js";
import { formatCountdown, formatDuration } from "../utils/time.js";

function headline({ totals, monitors }) {
  const active = totals.monitors - totals.paused;
  if (totals.monitors === 0) return "Nothing to watch yet";
  if (active === 0) return "Everything is paused";
  if (totals.down === 1) {
    return `${monitors.find((m) => m.status === "down" && !m.isPaused).name} is down`;
  }
  if (totals.down > 1) return `${totals.down} of ${active} are down`;
  if (totals.up < active) return "Waiting for the first checks";
  return active === 1 ? "Your monitor is up" : `All ${active} are up`;
}

function NextCheck({ monitors }) {
  const now = useNow();
  const times = monitors.filter((m) => !m.isPaused).map((m) => new Date(m.nextCheckAt).getTime());
  if (times.length === 0) return null;
  return <p className="next-check">{formatCountdown(Math.min(...times), now)}</p>;
}

function OpenIncidents({ incidents, monitors }) {
  const now = useNow(15_000);
  return (
    <ul className="open-incidents">
      {incidents.map((incident) => (
        <li key={incident.id}>
          <Link to={`/monitors/${incident.monitorId}`}>
            {monitors.find((m) => m.id === incident.monitorId)?.name}
          </Link>{" "}
          has been down for {formatDuration(now - new Date(incident.startedAt).getTime())}.{" "}
          {incident.cause}.
        </li>
      ))}
    </ul>
  );
}

function MonitorRow({ monitor }) {
  const last = monitor.recent.at(-1);
  return (
    <li className="monitor">
      <div className="monitor-name">
        <Link to={`/monitors/${monitor.id}`}>{monitor.name}</Link>
        <span>{monitor.url.replace(/^https?:\/\//, "")}</span>
      </div>
      <Trace checks={monitor.recent} isPaused={monitor.isPaused} />
      <div className="monitor-numbers">
        <Status status={monitor.status} isPaused={monitor.isPaused} />
        <span>
          <strong>{monitor.uptimePercent === null ? "No data" : `${monitor.uptimePercent}%`}</strong>
          up today
        </span>
        <span>
          <strong>{last?.ok ? `${last.ms} ms` : "None"}</strong>
          last answer
        </span>
      </div>
    </li>
  );
}

const needsAttention = (monitor) => monitor.status === "down" && !monitor.isPaused;

export default function DashboardPage() {
  const { data, error, refresh } = useLiveData(getDashboard);
  const [adding, setAdding] = useState(false);

  if (!data) {
    return error ? (
      <div className="notice">
        <p>{error}</p>
        <button className="button" onClick={refresh}>
          Try again
        </button>
      </div>
    ) : (
      <p className="notice">Loading your monitors…</p>
    );
  }

  const practice = data.monitors.find((m) => m.demoHealthy !== null && !m.isPaused);
  const monitors = data.monitors.toSorted((a, b) => needsAttention(b) - needsAttention(a));

  return (
    <>
      <div className={`page-head${data.totals.down > 0 ? " page-head-down" : ""}`}>
        <div>
          <h1 aria-live="polite">{headline(data)}</h1>
          <NextCheck monitors={monitors} />
        </div>
        <button className="button button-main" onClick={() => setAdding(true)}>
          Add a monitor
        </button>
      </div>

      {error && (
        <p className="form-error" role="alert">
          Showing the last known state. {error}
        </p>
      )}

      {data.openIncidents.length > 0 && (
        <OpenIncidents incidents={data.openIncidents} monitors={monitors} />
      )}

      {practice && (
        <PracticePanel monitorId={practice.id} healthy={practice.demoHealthy} refresh={refresh} />
      )}

      {monitors.length === 0 ? (
        <p className="notice">Add the address of a website or an API, and PulseCheck starts at once.</p>
      ) : (
        <>
          <ul className="monitors">
            {monitors.map((monitor) => (
              <MonitorRow key={monitor.id} monitor={monitor} />
            ))}
          </ul>
          <p className="legend">
            One beat is one check. A higher beat means a slower answer, and a red flat line means the
            check failed.
            {monitors.some((m) => m.recent.some((check) => check.sample)) &&
              " Pale beats are sample history that came with the demo."}
          </p>
        </>
      )}

      {adding && (
        <Modal title="Add a monitor" onClose={() => setAdding(false)}>
          <MonitorForm
            submitLabel="Start checking"
            onCancel={() => setAdding(false)}
            onSubmit={async (values) => {
              await createMonitor(values);
              setAdding(false);
              await refresh();
            }}
          />
        </Modal>
      )}
    </>
  );
}
