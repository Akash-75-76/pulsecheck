const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

export function formatDuration(ms) {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 1) return "less than a minute";
  if (minutes < 60) return plural(minutes, "minute");
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours >= 24) return plural(Math.floor(hours / 24), "day");
  return rest ? `${hours} h ${rest} min` : plural(hours, "hour");
}

export function formatDateTime(date) {
  return new Date(date).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

export function formatCountdown(date, now) {
  const seconds = Math.ceil((new Date(date).getTime() - now) / 1000);
  if (seconds <= 0) return "Checking now";
  if (seconds < 60) return `Next check in ${seconds} s`;
  return `Next check in ${Math.ceil(seconds / 60)} min`;
}
