import { useState } from "react";
import { formatDateTime } from "../utils/time.js";

const FIRST = 10;

export function CheckTable({ checks }) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? checks : checks.slice(0, FIRST);

  return (
    <>
      <table className="checks">
        <thead>
          <tr>
            <th scope="col">Time</th>
            <th scope="col">Result</th>
            <th scope="col">Response</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((check) => (
            <tr key={check._id}>
              <td>
                {formatDateTime(check.checkedAt)}
                {check.sample && <span className="tag">Sample</span>}
              </td>
              <td className={check.ok ? "good" : "bad"}>
                {check.ok ? `Up (${check.statusCode})` : check.error || "Failed"}
              </td>
              <td>{check.responseTimeMs != null ? `${check.responseTimeMs} ms` : "None"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {checks.length > FIRST && (
        <button className="button button-small" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show fewer" : `Show all ${checks.length}`}
        </button>
      )}
    </>
  );
}
