import { lazy, Suspense, useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { checkNow, getMonitor, listChecks, listIncidents, updateMonitor } from "../api/monitors.js";
import { CheckTable } from "../components/CheckTable.jsx";
import { DeleteDialog } from "../components/DeleteDialog.jsx";
import { IncidentCard } from "../components/IncidentCard.jsx";
import { Modal } from "../components/Modal.jsx";
import { MonitorForm } from "../components/MonitorForm.jsx";
import { PracticePanel } from "../components/PracticePanel.jsx";
import { Status } from "../components/Status.jsx";
import { useLiveData } from "../hooks/useLiveData.js";
import { useNow } from "../hooks/useNow.js";
import { formatCountdown } from "../utils/time.js";

// The chart library is the biggest part of the app, so only this page loads it.
const ResponseTimeChart = lazy(() => import("../components/ResponseTimeChart.jsx"));

function Numbers({ monitor }) {
  const now = useNow();
  const { uptime24h, uptime7d, averageMs, slowestMs } = monitor.stats;
  const show = (value, unit) => (value === null ? "No data" : `${value}${unit}`);
  return (
    <dl className="numbers">
      <div>
        <dt>Up in the last day</dt>
        <dd>{show(uptime24h, "%")}</dd>
      </div>
      <div>
        <dt>Up in the last week</dt>
        <dd>{show(uptime7d, "%")}</dd>
      </div>
      <div>
        <dt>Average answer today</dt>
        <dd>{show(averageMs, " ms")}</dd>
      </div>
      <div>
        <dt>Slowest answer today</dt>
        <dd>{show(slowestMs, " ms")}</dd>
      </div>
      <div>
        <dt>Every {monitor.intervalMinutes} min</dt>
        <dd>{monitor.isPaused ? "Paused" : formatCountdown(monitor.nextCheckAt, now)}</dd>
      </div>
    </dl>
  );
}

export default function MonitorDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const load = useCallback(async () => {
    const [monitor, checks, incidents] = await Promise.all([
      getMonitor(id),
      listChecks(id),
      listIncidents(id),
    ]);
    return { monitor: { ...monitor, id: monitor._id }, checks, incidents };
  }, [id]);
  const { data, error, refresh } = useLiveData(load);
  const [dialog, setDialog] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  if (!data) {
    return (
      <div className="notice">
        <p>{error || "Loading this monitor…"}</p>
        {error && <Link to="/">Back to all monitors</Link>}
      </div>
    );
  }

  const { monitor, checks, incidents } = data;

  async function act(action) {
    setActionError("");
    setBusy(true);
    try {
      await action();
      await refresh();
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Link to="/" className="back">
        All monitors
      </Link>
      <div className="page-head">
        <div>
          <h1>
            {monitor.name} <Status status={monitor.status} isPaused={monitor.isPaused} />
          </h1>
          <a className="address" href={monitor.url} target="_blank" rel="noreferrer">
            {monitor.url}
          </a>
        </div>
        <div className="actions">
          <button
            className="button button-main"
            onClick={() => act(() => checkNow(id))}
            disabled={busy || monitor.isPaused}
          >
            Check now
          </button>
          <button
            className="button"
            onClick={() => act(() => updateMonitor(id, { isPaused: !monitor.isPaused }))}
            disabled={busy}
          >
            {monitor.isPaused ? "Resume" : "Pause"}
          </button>
          <button className="button" onClick={() => setDialog("edit")}>
            Edit
          </button>
          <button className="button" onClick={() => setDialog("delete")}>
            Delete
          </button>
        </div>
      </div>

      {(actionError || error) && (
        <p className="form-error" role="alert">
          {actionError || `Showing the last known state. ${error}`}
        </p>
      )}

      {monitor.demo && !monitor.isPaused && (
        <PracticePanel monitorId={id} healthy={monitor.demo.healthy} refresh={refresh} />
      )}

      <Numbers monitor={monitor} />

      <section>
        <h2>Response time</h2>
        {checks.length < 2 ? (
          <p className="notice">The chart starts after two checks.</p>
        ) : (
          <div className="chart">
            <Suspense fallback={<p className="notice">Loading the chart…</p>}>
              <ResponseTimeChart checks={checks} />
            </Suspense>
          </div>
        )}
      </section>

      <section>
        <h2>Incidents</h2>
        {incidents.length === 0 ? (
          <p className="notice">None so far. An incident opens after two failed checks in a row.</p>
        ) : (
          <ul className="incidents">
            {incidents.map((incident) => (
              <IncidentCard key={incident._id} incident={incident} onUpdated={refresh} />
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2>Checks</h2>
        {checks.length === 0 ? (
          <p className="notice">The first check runs in a few seconds.</p>
        ) : (
          <CheckTable checks={checks} />
        )}
      </section>

      {dialog === "edit" && (
        <Modal title="Edit monitor" onClose={() => setDialog(null)}>
          <MonitorForm
            monitor={{ ...monitor, isPractice: Boolean(monitor.demo) }}
            submitLabel="Save changes"
            onCancel={() => setDialog(null)}
            onSubmit={async (values) => {
              await updateMonitor(id, values);
              setDialog(null);
              await refresh();
            }}
          />
        </Modal>
      )}
      {dialog === "delete" && (
        <DeleteDialog
          monitor={monitor}
          onClose={() => setDialog(null)}
          onDeleted={() => navigate("/")}
        />
      )}
    </>
  );
}
