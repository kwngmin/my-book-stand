/** 정한 시간 안에 limit 번까지만 true */
export function createThrottle({ limit, windowMs }: { limit: number; windowMs: number }) {
  const hits = new Map<string, number[]>();
  return (key: string, now = Date.now()) => {
    if (hits.size > 5000) hits.clear();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) return false;
    hits.set(key, [...recent, now]);
    return true;
  };
}
