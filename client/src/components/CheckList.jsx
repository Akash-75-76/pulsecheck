export function CheckList({ checks }) {
  return (
    <table className="check-list">
      <thead>
        <tr>
          <th>Time</th>
          <th>Result</th>
          <th>Status code</th>
          <th>Response time</th>
        </tr>
      </thead>
      <tbody>
        {checks.map((check) => (
          <tr key={check._id}>
            <td>{new Date(check.checkedAt).toLocaleString()}</td>
            <td>{check.ok ? "Up" : "Down"}</td>
            <td>{check.statusCode ?? "—"}</td>
            <td>{check.responseTimeMs != null ? `${check.responseTimeMs} ms` : "—"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
