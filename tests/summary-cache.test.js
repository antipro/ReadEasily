const test = require('node:test');
const assert = require('node:assert/strict');

test('Summary cache normalizes URLs, respects 24h TTL, and evicts oldest entries', async () => {
  const {
    normalizeCacheUrl,
    getCachedSummaryFromStore,
    putCachedSummaryInStore
  } = await import('../src/background/summary-cache.js');

  assert.equal(
    normalizeCacheUrl('https://example.com/post?id=42&utm_source=twitter#comments'),
    'https://example.com/post?id=42'
  );

  const now = 1_700_000_000_000;
  let store = {};
  store = putCachedSummaryInStore(
    store,
    'https://example.com/a#top',
    'deepseek-chat',
    { en: 'Summary A', zh: '摘要 A' },
    now
  );

  // Hit with different hash/utm params
  const hit = getCachedSummaryFromStore(
    store,
    'https://example.com/a?utm_medium=social#bottom',
    'deepseek-chat',
    now + 60_000
  );
  assert.deepEqual(hit, { en: 'Summary A', zh: '摘要 A' });

  // Miss when TTL expired (>24h)
  const expired = getCachedSummaryFromStore(
    store,
    'https://example.com/a',
    'deepseek-chat',
    now + 25 * 60 * 60 * 1000
  );
  assert.equal(expired, null);

  // Evicts oldest when exceeding maxEntries
  store = putCachedSummaryInStore(store, 'https://example.com/b', 'deepseek-chat', { en: 'B', zh: 'B' }, now + 1000, 100000, 2);
  store = putCachedSummaryInStore(store, 'https://example.com/c', 'deepseek-chat', { en: 'C', zh: 'C' }, now + 2000, 100000, 2);
  assert.equal(Object.keys(store).length, 2);
  assert.equal(getCachedSummaryFromStore(store, 'https://example.com/a', 'deepseek-chat', now + 2500, 100000), null);
  assert.deepEqual(getCachedSummaryFromStore(store, 'https://example.com/c', 'deepseek-chat', now + 2500, 100000), { en: 'C', zh: 'C' });
});
