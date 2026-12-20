import { useState } from "react";
import { updateIncident } from "../api/incidents.js";
import { describeApiError } from "../utils/formErrors.js";

function formatDuration(ms) {
  const minutes = Math.max(0, Math.floor(ms / 60000));
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const remMinutes = minutes % 60;
  return `${hours}h ${remMinutes}m`;
}

export function IncidentCard({ incident, onUpdated }) {
  const [editing, setEditing] = useState(false);
  const [rootCause, setRootCause] = useState(incident.rootCause ?? "");
  const [resolutionNotes, setResolutionNotes] = useState(incident.resolutionNotes ?? "");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const duration = incident.isOpen
    ? formatDuration(Date.now() - new Date(incident.startedAt).getTime())
    : formatDuration(new Date(incident.resolvedAt).getTime() - new Date(incident.startedAt).getTime());

  async function handleSave() {
    setFormError("");
    setSaving(true);
    try {
      const updated = await updateIncident(incident._id, { rootCause, resolutionNotes });
      onUpdated(updated);
      setEditing(false);
    } catch (err) {
      setFormError(describeApiError(err).formError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="incident-card">
      <div className="incident-header">
        <span className={incident.isOpen ? "incident-open" : "incident-closed"}>
          {incident.isOpen ? "● Ongoing" : "● Resolved"}
        </span>
        <span>Started {new Date(incident.startedAt).toLocaleString()}</span>
        <span>Duration: {duration}{incident.isOpen ? " (so far)" : ""}</span>
      </div>

      {editing ? (
        <div className="incident-edit">
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <label>
            Root cause
            <textarea
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
              maxLength={1000}
            />
          </label>
          <label>
            Resolution notes
            <textarea
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              maxLength={1000}
            />
          </label>
          <div className="form-actions">
            <button onClick={handleSave} disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
            <button type="button" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="incident-notes">
          <p>
            <strong>What failed:</strong> {incident.cause || "Not recorded"}
          </p>
          <p>
            <strong>Root cause:</strong> {incident.rootCause || "Not recorded"}
          </p>
          <p>
            <strong>Resolution:</strong> {incident.resolutionNotes || "Not recorded"}
          </p>
          <button onClick={() => setEditing(true)}>Edit notes</button>
        </div>
      )}
    </li>
  );
}
