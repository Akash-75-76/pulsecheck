import { useState } from "react";
import { describeApiError } from "../utils/formErrors.js";

const INTERVAL_OPTIONS = [1, 5, 15];

export function MonitorForm({ initialValues, onSubmit, onCancel, submitLabel }) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [url, setUrl] = useState(initialValues?.url ?? "");
  const [intervalMinutes, setIntervalMinutes] = useState(initialValues?.intervalMinutes ?? 5);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function validate() {
    const errors = {};
    if (!name.trim()) errors.name = "Name is required";
    if (!url.trim()) errors.url = "URL is required";
    if (!INTERVAL_OPTIONS.includes(Number(intervalMinutes))) {
      errors.intervalMinutes = "Choose 1, 5 or 15 minutes";
    }
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError("");
    const errors = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        url: url.trim(),
        intervalMinutes: Number(intervalMinutes),
      });
    } catch (err) {
      const described = describeApiError(err);
      setFormError(described.formError);
      setFieldErrors(described.fieldErrors);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="monitor-form" onSubmit={handleSubmit} noValidate>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <label>
        Name
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      {fieldErrors.name && <p className="field-error">{fieldErrors.name}</p>}
      <label>
        URL
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com"
        />
      </label>
      {fieldErrors.url && <p className="field-error">{fieldErrors.url}</p>}
      <label>
        Check every
        <select value={intervalMinutes} onChange={(e) => setIntervalMinutes(e.target.value)}>
          {INTERVAL_OPTIONS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} minute{minutes === 1 ? "" : "s"}
            </option>
          ))}
        </select>
      </label>
      {fieldErrors.intervalMinutes && <p className="field-error">{fieldErrors.intervalMinutes}</p>}
      <div className="form-actions">
        <button type="submit" disabled={submitting}>
          {submitting ? "Saving…" : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
