export const SUMMARY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MAX_CACHE_ENTRIES = 100;

const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
  'fbclid', 'gclid', 'mc_cid', 'mc_eid', 'spm', 'from'
]);

export function normalizeCacheUrl(rawUrl) {
  if (!rawUrl) return '';
  try {
    const u = new URL(rawUrl);
    u.hash = '';
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAMS.has(key.toLowerCase())) {
        u.searchParams.delete(key);
      }
    }
    return u.toString();
  } catch {
    return String(rawUrl).split('#')[0].trim();
  }
}

export function getCachedSummaryFromStore(cacheObj, url, model, now = Date.now(), ttlMs = SUMMARY_TTL_MS) {
  const normUrl = normalizeCacheUrl(url);
  if (!normUrl || !cacheObj) return null;
  const key = `${normUrl}::${model || ''}`;
  const entry = cacheObj[key];
  if (!entry || !entry.summary) return null;
  if (now - entry.updatedAt > ttlMs) return null;
  return entry.summary;
}

export function putCachedSummaryInStore(
  cacheObj,
  url,
  model,
  summary,
  now = Date.now(),
  ttlMs = SUMMARY_TTL_MS,
  maxEntries = MAX_CACHE_ENTRIES
) {
  const normUrl = normalizeCacheUrl(url);
  if (!normUrl || !summary) return cacheObj || {};

  const next = { ...(cacheObj || {}) };
  // Prune expired entries first
  for (const [k, v] of Object.entries(next)) {
    if (!v || now - v.updatedAt > ttlMs) {
      delete next[k];
    }
  }

  const key = `${normUrl}::${model || ''}`;
  next[key] = { summary, updatedAt: now };

  // Evict oldest entries if exceeding maxEntries
  const entries = Object.entries(next);
  if (entries.length > maxEntries) {
    entries.sort((a, b) => a[1].updatedAt - b[1].updatedAt);
    const toRemove = entries.length - maxEntries;
    for (let i = 0; i < toRemove; i++) {
      delete next[entries[i][0]];
    }
  }

  return next;
}
