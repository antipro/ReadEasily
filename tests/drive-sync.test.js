const test = require('node:test');
const assert = require('node:assert/strict');

test('Google Drive sync uploads and downloads vocabularies with OAuth token', async () => {
  const {
    uploadVocabulariesToDrive,
    downloadVocabulariesFromDrive
  } = await import('../src/background/drive-sync.js');

  let uploadedMethod = '';
  const mockFetch = async (url, opts = {}) => {
    if (url.includes('/drive/v3/files?q=')) {
      return {
        ok: true,
        json: async () => ({ files: [{ id: 'file_123', name: 'readeasily-vocabularies.json' }] })
      };
    }
    if (url.includes('/upload/drive/v3/files/file_123')) {
      uploadedMethod = opts.method;
      return { ok: true, json: async () => ({ id: 'file_123' }) };
    }
    if (url.includes('/drive/v3/files/file_123?alt=media')) {
      return { ok: true, json: async () => ({ masteredWords: ['deprecate', 'mitigate'] }) };
    }
    return { ok: false, status: 404 };
  };

  const uploadRes = await uploadVocabulariesToDrive({
    accessToken: 'ya29.test_token',
    words: ['deprecate', 'bottleneck'],
    fetchImpl: mockFetch
  });
  assert.equal(uploadRes.id, 'file_123');
  assert.equal(uploadedMethod, 'PATCH');

  const downloaded = await downloadVocabulariesFromDrive({
    accessToken: 'ya29.test_token',
    fetchImpl: mockFetch
  });
  assert.deepEqual(downloaded, ['deprecate', 'mitigate']);
});
