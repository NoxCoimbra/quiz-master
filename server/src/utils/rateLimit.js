// Balde de fichas: `burst` de rajada, reabastecido a `perSecond`.
function createBucket({ burst, perSecond, now = Date.now }) {
  let tokens = burst;
  let last = now();
  return {
    take() {
      const t = now();
      tokens = Math.min(burst, tokens + ((t - last) / 1000) * perSecond);
      last = t;
      if (tokens < 1) return false;
      tokens -= 1;
      return true;
    },
  };
}

// Limite por chave (ex: IP) em janela fixa: `max` ocorrências por `windowMs`.
function createKeyedLimiter({ max, windowMs, now = Date.now }) {
  const hits = new Map(); // key -> { count, resetAt }
  function current(key) {
    const entry = hits.get(key);
    if (entry && entry.resetAt > now()) return entry;
    hits.delete(key);
    return null;
  }
  return {
    blocked: (key) => (current(key)?.count || 0) >= max,
    hit(key) {
      const entry = current(key);
      if (entry) entry.count += 1;
      else hits.set(key, { count: 1, resetAt: now() + windowMs });
    },
    prune() {
      for (const key of [...hits.keys()]) current(key);
    },
  };
}

module.exports = { createBucket, createKeyedLimiter };
