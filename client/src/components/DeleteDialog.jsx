import { useState } from "react";
import { deleteMonitor } from "../api/monitors.js";
import { Modal } from "./Modal.jsx";

export function DeleteDialog({ monitor, onDeleted, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleDelete() {
    setBusy(true);
    try {
      await deleteMonitor(monitor.id);
      onDeleted();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <Modal title={`Delete ${monitor.name}?`} onClose={onClose}>
      <p>Its checks and incidents are deleted too. You can't undo this.</p>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button className="button button-danger" onClick={handleDelete} disabled={busy}>
          {busy ? "Deleting…" : "Delete monitor"}
        </button>
        <button className="button" onClick={onClose}>
          Keep it
        </button>
      </div>
    </Modal>
  );
}
