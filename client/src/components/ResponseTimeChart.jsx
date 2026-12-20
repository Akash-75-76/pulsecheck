import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export function ResponseTimeChart({ checks }) {
  // The API returns newest first; the chart should read left-to-right chronologically.
  const data = [...checks].reverse().map((check) => ({
    time: new Date(check.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    responseTimeMs: check.responseTimeMs ?? null,
  }));

  return (
    <ResponsiveContainer width="100%" height={250}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="time" />
        <YAxis unit="ms" />
        <Tooltip />
        <Line type="monotone" dataKey="responseTimeMs" stroke="#2563eb" dot={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
