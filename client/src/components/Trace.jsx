const STEP = 14;
const HEIGHT = 56;
const BASE = 36;

// One heartbeat per check. Slow answers beat higher, failed checks flatline.
function beat(x, ms) {
  const height = 9 + 19 * Math.min(1, (ms ?? 0) / 800);
  const at = (part, y) => `L${(x + part * STEP).toFixed(1)} ${(BASE + y).toFixed(1)}`;
  return [
    at(0.3, 0),
    at(0.4, 3),
    at(0.52, -height),
    at(0.64, height * 0.32),
    at(0.74, 0),
    at(1, 0),
  ].join("");
}

export function Trace({ checks, isPaused = false, label }) {
  const width = Math.max(checks.length, 1) * STEP;
  const parts = [];

  checks.forEach((check, i) => {
    const kind = check.ok ? "ok" : "fail";
    const last = parts.at(-1);
    const x = i * STEP;
    const d = check.ok ? beat(x, check.ms) : `L${x + STEP} ${BASE}`;
    if (last && last.kind === kind && last.sample === Boolean(check.sample)) last.d += d;
    else parts.push({ kind, sample: Boolean(check.sample), d: `M${x} ${BASE}${d}` });
  });

  const latest = checks.at(-1);
  const failed = checks.filter((check) => !check.ok).length;
  const summary =
    checks.length === 0 ? "No checks yet" : `Last ${checks.length} checks: ${failed} failed`;

  return (
    <div className={`trace${isPaused ? " trace-paused" : ""}`} role="img" aria-label={label || summary}>
      <svg width={width + 6} height={HEIGHT} viewBox={`0 0 ${width + 6} ${HEIGHT}`} aria-hidden="true">
        {parts.map((part) => (
          <path
            key={part.d}
            className={`trace-${part.kind}${part.sample ? " trace-sample" : ""}`}
            d={part.d}
          />
        ))}
        {latest && !isPaused && (
          <circle
            key={latest.at}
            className={latest.ok ? "trace-dot" : "trace-dot trace-dot-fail"}
            cx={width}
            cy={BASE}
            r="3"
          />
        )}
      </svg>
    </div>
  );
}
