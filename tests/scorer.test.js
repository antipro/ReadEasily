const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const { extractCoreVocabulary, isKnownBasicWord } = require('../src/content/scorer.js');

const ngslList = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../data/ngsl.json'), 'utf8')
);
const ngslSet = new Set(ngslList);

test('NGSL filters out common basic words and their inflections', () => {
  assert.equal(isKnownBasicWord('something', ngslSet), true);
  assert.equal(isKnownBasicWord('important', ngslSet), true);
  assert.equal(isKnownBasicWord('running', ngslSet), true);
  assert.equal(isKnownBasicWord('deprecate', ngslSet), false);
  assert.equal(isKnownBasicWord('bottleneck', ngslSet), false);
});

test('extractCoreVocabulary extracts domain words and respects masteredSet + title boost', () => {
  const title = 'Why we deprecate the legacy kernel bottleneck';
  const bodyText = `
    Something important happened when we profiled the kernel scheduler.
    The legacy subsystem introduced a severe bottleneck under heavy I/O contention.
    To mitigate this latency spike, we decided to deprecate the old polling loop
    and refactor the bootloader initialization sequence. Deprecating legacy hooks
    also helps eliminate redundant context switches and mitigate memory fragmentation.
  `;

  const results = extractCoreVocabulary({
    title,
    bodyText,
    ngslSet,
    masteredSet: new Set(['latency']),
    limit: 10
  });

  const words = results.map((r) => r.word);
  assert.ok(words.includes('deprecate'), 'should include deprecate');
  assert.ok(words.includes('kernel'), 'should include kernel');
  assert.ok(words.includes('bottleneck'), 'should include bottleneck');
  assert.ok(words.includes('mitigate'), 'should include mitigate');
  assert.ok(!words.includes('something'), 'should exclude NGSL word something');
  assert.ok(!words.includes('important'), 'should exclude NGSL word important');
  assert.ok(!words.includes('latency'), 'should exclude mastered word latency');

  // Title words should rank near the top
  const top3 = words.slice(0, 3);
  assert.ok(top3.includes('deprecate') || top3.includes('kernel') || top3.includes('bottleneck'));
});
