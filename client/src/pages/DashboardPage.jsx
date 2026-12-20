import { useState, useEffect, useCallback } from "react";
import { listMonitors, createMonitor, updateMonitor, deleteMonitor } from "../api/monitors.js";
import { getDashboard } from "../api/dashboard.js";
import { SummaryCards } from "../components/SummaryCards.jsx";
import { MonitorListItem } from "../components/MonitorListItem.jsx";
import { MonitorForm } from "../components/MonitorForm.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const REFRESH_INTERVAL_MS = 30_000;

export default function DashboardPage() {
  const { logout } = useAuth();
  const [monitors, setMonitors] = useState([]);
  const [totals, setTotals] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [formMode, setFormMode] = useState(null); // null | "add" | the monitor being edited

  const load = useCallback(async ({ showLoading } = {}) => {
    if (showLoading) setLoading(true);
    try {
      const [monitorList, dashboard] = await Promise.all([listMonitors(), getDashboard()]);
      const uptimeById = new Map(dashboard.monitors.map((m) => [m.id, m.uptimePercent]));
      const merged = monitorList.map((m) => ({
        ...m,
        id: m._id,
        uptimePercent: uptimeById.get(m._id) ?? null,
      }));
      setMonitors(merged);
      setTotals(dashboard.totals);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load the dashboard.");
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load({ showLoading: true });
    const timer = setInterval(() => load({ showLoading: false }), REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [load]);

  async function handleCreate(values) {
    await createMonitor(values);
    setFormMode(null);
    await load({ showLoading: false });
  }

  async function handleUpdate(id, values) {
    await updateMonitor(id, values);
    setFormMode(null);
    await load({ showLoading: false });
  }

  async function handleTogglePause(monitor) {
    setActionError("");
    try {
      await updateMonitor(monitor.id, { isPaused: !monitor.isPaused });
      await load({ showLoading: false });
    } catch (err) {
      setActionError(err.message || "Could not update the monitor.");
    }
  }

  async function handleDelete(monitor) {
    if (!window.confirm(`Delete "${monitor.name}"? This also deletes its checks and incidents.`)) {
      return;
    }
    setActionError("");
    try {
      await deleteMonitor(monitor.id);
      await load({ showLoading: false });
    } catch (err) {
      setActionError(err.message || "Could not delete the monitor.");
    }
  }

  if (loading) {
    return <p className="state-message">Loading dashboard…</p>;
  }

  if (error) {
    return (
      <div className="state-message">
        <p>{error}</p>
        <button onClick={() => load({ showLoading: true })}>Retry</button>
      </div>
    );
  }

  return (
    <div className="dashboard-page">
      <header className="dashboard-header">
        <h1>PulseCheck</h1>
        <button onClick={logout}>Log out</button>
      </header>

      {totals && <SummaryCards totals={totals} />}

      <div className="dashboard-toolbar">
        <h2>Monitors</h2>
        <button onClick={() => setFormMode("add")}>Add monitor</button>
      </div>

      {actionError && (
        <p className="form-error" role="alert">
          {actionError}
        </p>
      )}

      {formMode === "add" && (
        <MonitorForm
          key="add"
          submitLabel="Add monitor"
          onSubmit={handleCreate}
          onCancel={() => setFormMode(null)}
        />
      )}
      {formMode && formMode !== "add" && (
        <MonitorForm
          key={formMode.id}
          initialValues={formMode}
          submitLabel="Save changes"
          onSubmit={(values) => handleUpdate(formMode.id, values)}
          onCancel={() => setFormMode(null)}
        />
      )}

      {monitors.length === 0 ? (
        <p className="state-message">No monitors yet — add one to get started.</p>
      ) : (
        <ul className="monitor-list">
          {monitors.map((monitor) => (
            <MonitorListItem
              key={monitor.id}
              monitor={monitor}
              onEdit={setFormMode}
              onTogglePause={handleTogglePause}
              onDelete={handleDelete}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
