const test = require('node:test');
const assert = require('node:assert/strict');

test('LLM summary normalizes endpoints, parses JSON/plain responses, and calls OpenAI-compatible API', async () => {
  const {
    normalizeBaseUrl,
    parseSummaryResponse,
    summarizeWithLLM
  } = await import('../src/background/llm.js');

  assert.equal(normalizeBaseUrl('https://api.deepseek.com/v1/'), 'https://api.deepseek.com/v1/chat/completions');
  assert.equal(normalizeBaseUrl('https://api.openai.com/v1/chat/completions'), 'https://api.openai.com/v1/chat/completions');

  const jsonParsed = parseSummaryResponse('```json\n{"en":"This article explains consensus.","zh":"本文解释了共识机制。"}\n```');
  assert.deepEqual(jsonParsed, {
    en: 'This article explains consensus.',
    zh: '本文解释了共识机制。'
  });

  const plainParsed = parseSummaryResponse('A short plain-text summary.');
  assert.equal(plainParsed.en, 'A short plain-text summary.');

  let capturedUrl = '';
  let capturedBody = null;
  const mockFetch = async (url, opts) => {
    capturedUrl = url;
    capturedBody = JSON.parse(opts.body);
    return {
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                en: 'The post analyzes kernel scheduler bottlenecks and explains why deprecating legacy polling loops mitigates latency spikes.',
                zh: '本文分析了内核调度器瓶颈，并解释了为何弃用旧版轮询循环可以缓解延迟飙升。'
              })
            }
          }
        ]
      })
    };
  };

  const result = await summarizeWithLLM({
    title: 'Kernel Bottlenecks',
    bodyText: 'Detailed article body...',
    config: {
      enabled: true,
      baseUrl: 'https://api.deepseek.com/v1',
      model: 'deepseek-chat',
      apiKey: 'sk-test-123'
    },
    fetchImpl: mockFetch
  });

  assert.equal(capturedUrl, 'https://api.deepseek.com/v1/chat/completions');
  assert.equal(capturedBody.model, 'deepseek-chat');
  assert.match(result.en, /kernel scheduler/i);
  assert.match(result.zh, /内核调度器/);
});
