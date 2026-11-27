/**
 * Chunked chrome.storage.sync helper for zero-config cross-device vocabulary sync.
 * Each chrome.storage.sync item has an 8,192-byte limit; we stay safely under 6,000 bytes per chunk.
 */

export const SYNC_CHUNK_PREFIX = 'sync_vocab_';
export const SYNC_META_KEY = 'sync_vocab_meta';
export const MAX_CHUNK_BYTES = 5800;

export function chunkWordsForSync(words, maxBytes = MAX_CHUNK_BYTES) {
  const uniqueSorted = [...new Set((words || []).map((w) => String(w).trim().toLowerCase()).filter(Boolean))].sort();
  const chunks = [];
  let current = [];
  let currentBytes = 2; // []

  for (const word of uniqueSorted) {
    const itemBytes = JSON.stringify(word).length + (current.length > 0 ? 1 : 0);
    if (current.length > 0 && currentBytes + itemBytes > maxBytes) {
      chunks.push(current);
      current = [word];
      currentBytes = 2 + JSON.stringify(word).length;
    } else {
      current.push(word);
      currentBytes += itemBytes;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

export function buildSyncPayload(words, updatedAt = new Date().toISOString()) {
  const chunks = chunkWordsForSync(words);
  const payload = {
    [SYNC_META_KEY]: {
      chunks: chunks.length,
      count: chunks.reduce((acc, c) => acc + c.length, 0),
      updatedAt
    }
  };
  chunks.forEach((chunk, idx) => {
    payload[`${SYNC_CHUNK_PREFIX}${idx}`] = chunk;
  });
  return payload;
}

export function readWordsFromSyncData(syncData) {
  if (!syncData || !syncData[SYNC_META_KEY]) return [];
  const chunkCount = Number(syncData[SYNC_META_KEY].chunks) || 0;
  const words = [];
  for (let i = 0; i < chunkCount; i++) {
    const chunk = syncData[`${SYNC_CHUNK_PREFIX}${i}`];
    if (Array.isArray(chunk)) {
      words.push(...chunk);
    }
  }
  return [...new Set(words)];
}
