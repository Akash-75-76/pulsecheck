import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatDateTime } from "../utils/time.js";

const formatTime = (at) => new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

// Each run of failed checks becomes one red band, up to the next good check.
function findOutages(points) {
  const outages = [];
  points.forEach((point, i) => {
    if (point.ok) return;
    const end = points[i + 1]?.at ?? point.at;
    const last = outages.at(-1);
    if (last && last.end === point.at) last.end = end;
    else outages.push({ start: point.at, end });
  });
  return outages;
}

function ChartTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { at, ok, taken, error } = payload[0].payload;
  return (
    <div className="chart-tip">
      <strong>{ok ? `${taken} ms` : "Failed"}</strong>
      <span>{formatDateTime(at)}</span>
      {error && <span>{error}</span>}
    </div>
  );
}

export default function ResponseTimeChart({ checks }) {
  // The API returns newest first. A chart reads from old to new.
  const points = [...checks].reverse().map((check) => ({
    at: new Date(check.checkedAt).getTime(),
    ok: check.ok,
    taken: check.responseTimeMs,
    ms: check.ok ? check.responseTimeMs : 0,
    error: check.error,
  }));

  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={points} margin={{ top: 12, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid stroke="var(--grid)" />
        <XAxis
          dataKey="at"
          type="number"
          scale="time"
          domain={["dataMin", "dataMax"]}
          tickFormatter={formatTime}
          tick={{ fill: "var(--soft)", fontSize: 13 }}
          stroke="var(--line)"
          minTickGap={48}
        />
        <YAxis
          unit=" ms"
          width={66}
          tick={{ fill: "var(--soft)", fontSize: 13 }}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        {findOutages(points).map((outage) => (
          <ReferenceArea
            key={outage.start}
            x1={outage.start}
            x2={outage.end}
            fill="var(--down)"
            fillOpacity={0.14}
            stroke="var(--down)"
            strokeOpacity={0.5}
          />
        ))}
        <Tooltip content={<ChartTip />} />
        <Area
          type="linear"
          dataKey="ms"
          stroke="var(--brand)"
          strokeWidth={2}
          fill="var(--brand)"
          fillOpacity={0.08}
          isAnimationActive={false}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
