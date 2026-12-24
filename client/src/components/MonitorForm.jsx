import { useState } from "react";
import { describeApiError } from "../utils/formErrors.js";
import { Field } from "./Field.jsx";

const INTERVAL_OPTIONS = [1, 5, 15];

export function MonitorForm({ monitor, onSubmit, onCancel, submitLabel }) {
  const [name, setName] = useState(monitor?.name ?? "");
  const [url, setUrl] = useState(monitor?.url ?? "");
  const [intervalMinutes, setIntervalMinutes] = useState(monitor?.intervalMinutes ?? 5);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const isPractice = monitor?.isPractice ?? false;

  async function handleSubmit(e) {
    e.preventDefault();
    const errors = {};
    if (!name.trim()) errors.name = "Give it a name";
    if (!url.trim()) errors.url = "Enter the address to check";
    setFormError("");
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const values = { name: name.trim(), intervalMinutes: Number(intervalMinutes) };
      if (!isPractice) values.url = url.trim();
      await onSubmit(values);
    } catch (err) {
      const described = describeApiError(err);
      setFieldErrors(described.fieldErrors);
      if (Object.keys(described.fieldErrors).length === 0) setFormError(described.formError);
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}
      <Field label="Name" error={fieldErrors.name}>
        {(props) => (
          <input {...props} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        )}
      </Field>
      <Field
        label="Address"
        error={fieldErrors.url}
        hint={isPractice ? "The practice API has a fixed address." : undefined}
      >
        {(props) => (
          <input
            {...props}
            type="url"
            inputMode="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            disabled={isPractice}
          />
        )}
      </Field>
      <Field label="Check every" error={fieldErrors.intervalMinutes}>
        {(props) => (
          <select
            {...props}
            value={intervalMinutes}
            onChange={(e) => setIntervalMinutes(e.target.value)}
          >
            {INTERVAL_OPTIONS.map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes === 1 ? "1 minute" : `${minutes} minutes`}
              </option>
            ))}
          </select>
        )}
      </Field>
      <div className="actions">
        <button className="button button-main" type="submit" disabled={submitting}>
          {submitting ? "Saving…" : submitLabel}
        </button>
        <button className="button" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
