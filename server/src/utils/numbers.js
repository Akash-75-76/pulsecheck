// 3 of 4 → 75, with two decimals at most. No checks → null, not 0.
export function percent(part, total) {
  if (!total) return null;
  return Math.round((part / total) * 10000) / 100;
}
