const test = require('node:test');
const assert = require('node:assert/strict');

test('Chrome sync chunks words safely under 8KB item limit and reconstructs them', async () => {
  const {
    chunkWordsForSync,
    buildSyncPayload,
    readWordsFromSyncData,
    SYNC_META_KEY
  } = await import('../src/background/chrome-sync.js');

  const words = Array.from({ length: 1200 }, (_, i) => `vocabularyword${i}`);
  const chunks = chunkWordsForSync(words);
  assert.ok(chunks.length >= 3, 'should split 1200 words into multiple chunks');
  for (const chunk of chunks) {
    assert.ok(JSON.stringify(chunk).length <= 5800, 'each chunk must stay under 5800 bytes');
  }

  const payload = buildSyncPayload(words, '2026-11-26T00:00:00.000Z');
  assert.equal(payload[SYNC_META_KEY].count, 1200);

  const restored = readWordsFromSyncData(payload);
  assert.equal(restored.length, 1200);
  assert.ok(restored.includes('vocabularyword0'));
  assert.ok(restored.includes('vocabularyword1199'));
});
