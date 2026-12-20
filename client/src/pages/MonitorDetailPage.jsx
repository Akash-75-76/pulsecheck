import { useState, useEffect, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { listMonitors, listChecks, listIncidents } from "../api/monitors.js";
import { StatusBadge } from "../components/StatusBadge.jsx";
import { ResponseTimeChart } from "../components/ResponseTimeChart.jsx";
import { CheckList } from "../components/CheckList.jsx";
import { IncidentList } from "../components/IncidentList.jsx";

const REFRESH_INTERVAL_MS = 30_000;

export default function MonitorDetailPage() {
  const { id } = useParams();
  const [monitor, setMonitor] = useState(null);
  const [checks, setChecks] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    async ({ showLoading } = {}) => {
      if (showLoading) setLoading(true);
      try {
        const [monitorList, checkList, incidentList] = await Promise.all([
          listMonitors(),
          listChecks(id),
          listIncidents(id),
        ]);
        const found = monitorList.find((m) => m._id === id);
        if (!found) {
          setError("Monitor not found.");
          return;
        }
        setMonitor(found);
        setChecks(checkList);
        setIncidents(incidentList);
        setError("");
      } catch (err) {
        setError(err.message || "Could not load this monitor.");
      } finally {
        if (showLoading) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    load({ showLoading: true });
    const timer = setInterval(() => load({ showLoading: false }), REFRESH_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [load]);

  function handleIncidentUpdated(updated) {
    setIncidents((prev) => prev.map((inc) => (inc._id === updated._id ? updated : inc)));
  }

  if (loading) {
    return <p className="state-message">Loading monitor…</p>;
  }

  if (error) {
    return (
      <div className="state-message">
        <p>{error}</p>
        <Link to="/">Back to dashboard</Link>
      </div>
    );
  }

  return (
    <div className="monitor-detail-page">
      <Link to="/" className="back-link">
        ← Back to dashboard
      </Link>
      <header className="monitor-detail-header">
        <div>
          <h1>{monitor.name}</h1>
          <p className="monitor-url">{monitor.url}</p>
        </div>
        <StatusBadge status={monitor.status} isPaused={monitor.isPaused} />
      </header>

      <section>
        <h2>Response time</h2>
        {checks.length === 0 ? (
          <p className="state-message">No checks yet.</p>
        ) : (
          <ResponseTimeChart checks={checks} />
        )}
      </section>

      <section>
        <h2>Recent checks</h2>
        {checks.length === 0 ? (
          <p className="state-message">No checks yet.</p>
        ) : (
          <CheckList checks={checks} />
        )}
      </section>

      <section>
        <h2>Incidents</h2>
        {incidents.length === 0 ? (
          <p className="state-message">No incidents yet.</p>
        ) : (
          <IncidentList incidents={incidents} onUpdated={handleIncidentUpdated} />
        )}
      </section>
    </div>
  );
}
