const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

test('Hybrid dictionary lookup uses local ECDICT first and falls back to online API', async () => {
  const { lookupLocal, lookupWordsHybrid } = await import('../src/background/dictionary.js');
  const ecdictMap = JSON.parse(
    fs.readFileSync(path.join(__dirname, '../data/ecdict.json'), 'utf8')
  );

  // 1. Local ECDICT exact & inflection match
  const deprecate = lookupLocal('deprecate', ecdictMap);
  assert.ok(deprecate);
  assert.equal(deprecate.source, 'ecdict');
  assert.ok(deprecate.en.length > 0);
  assert.ok(deprecate.zh.length > 0);

  const mitigating = lookupLocal('mitigating', ecdictMap);
  assert.ok(mitigating);
  assert.equal(mitigating.source, 'ecdict');

  // Lemma fallback when inflected form isn't a standalone headword
  const deprecating = lookupLocal('deprecating', ecdictMap);
  assert.ok(deprecating);
  assert.equal(deprecating.word, 'deprecate');
  assert.equal(deprecating.source, 'ecdict');

  // 2. Hybrid lookup with mocked online fallback for word not in ECDICT (e.g., bootloader)
  const mockFetch = async (url) => {
    if (url.includes('dictionaryapi.dev')) {
      return {
        ok: true,
        json: async () => [
          {
            phonetic: '/ˈbuːtˌloʊdər/',
            meanings: [
              {
                partOfSpeech: 'noun',
                definitions: [{ definition: 'A program that loads an operating system when a computer starts.' }]
              }
            ]
          }
        ]
      };
    }
    if (url.includes('mymemory.translated.net')) {
      return {
        ok: true,
        json: async () => ({
          responseData: { translatedText: '引导加载程序' }
        })
      };
    }
    return { ok: false };
  };

  const results = await lookupWordsHybrid(
    [{ word: 'deprecate', surfaceForm: 'deprecate', score: 5 }, { word: 'bootloader', surfaceForm: 'bootloader', score: 4 }],
    { ecdictMap, fetchImpl: mockFetch }
  );

  assert.equal(results.length, 2);
  assert.equal(results[0].word, 'deprecate');
  assert.equal(results[0].source, 'ecdict');
  assert.equal(results[1].word, 'bootloader');
  assert.equal(results[1].source, 'online');
  assert.equal(results[1].zh, '引导加载程序');
  assert.match(results[1].en, /operating system/);
});
