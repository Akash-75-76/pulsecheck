import { useState } from "react";
import { updateIncident } from "../api/incidents.js";
import { useNow } from "../hooks/useNow.js";
import { describeApiError } from "../utils/formErrors.js";
import { formatDateTime, formatDuration } from "../utils/time.js";
import { Field } from "./Field.jsx";

function NotesForm({ incident, onSaved, onCancel }) {
  const [rootCause, setRootCause] = useState(incident.rootCause ?? "");
  const [resolutionNotes, setResolutionNotes] = useState(incident.resolutionNotes ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      onSaved(await updateIncident(incident._id, { rootCause, resolutionNotes }));
    } catch (err) {
      setError(describeApiError(err).formError);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <Field label="What caused it?">
        {(props) => (
          <textarea {...props} rows="2" maxLength={1000} value={rootCause} onChange={(e) => setRootCause(e.target.value)} />
        )}
      </Field>
      <Field label="What fixed it?">
        {(props) => (
          <textarea {...props} rows="2" maxLength={1000} value={resolutionNotes} onChange={(e) => setResolutionNotes(e.target.value)} />
        )}
      </Field>
      <div className="actions">
        <button className="button button-main" type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save notes"}
        </button>
        <button className="button" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function IncidentCard({ incident, onUpdated }) {
  const [editing, setEditing] = useState(false);
  const now = useNow(15_000);
  const end = incident.isOpen ? now : new Date(incident.resolvedAt).getTime();
  const duration = formatDuration(end - new Date(incident.startedAt).getTime());
  const hasNotes = incident.rootCause || incident.resolutionNotes;

  return (
    <li className={`incident${incident.isOpen ? " incident-open" : ""}`}>
      <div className="incident-head">
        <h3>{incident.isOpen ? `Down for ${duration}` : `Was down for ${duration}`}</h3>
        {incident.sample && <span className="tag">Sample</span>}
        <p>
          {formatDateTime(incident.startedAt)}
          {!incident.isOpen && ` to ${formatDateTime(incident.resolvedAt)}`}
        </p>
      </div>
      {editing ? (
        <NotesForm
          incident={incident}
          onCancel={() => setEditing(false)}
          onSaved={(updated) => {
            onUpdated(updated);
            setEditing(false);
          }}
        />
      ) : (
        <>
          <dl>
            <dt>What the check saw</dt>
            <dd>{incident.cause || "Not recorded"}</dd>
            {hasNotes && (
              <>
                <dt>Cause</dt>
                <dd>{incident.rootCause || "Not written down yet"}</dd>
                <dt>Fix</dt>
                <dd>{incident.resolutionNotes || "Not written down yet"}</dd>
              </>
            )}
          </dl>
          <button className="button button-small" onClick={() => setEditing(true)}>
            {hasNotes ? "Edit notes" : "Write down the cause and the fix"}
          </button>
        </>
      )}
    </li>
  );
}
