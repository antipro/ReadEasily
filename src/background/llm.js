/**
 * Optional LLM-based ~50-word article summary generator (OpenAI-compatible API).
 */

export const DEFAULT_LLM_CONFIG = {
  enabled: false,
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  apiKey: ''
};

export function normalizeBaseUrl(baseUrl) {
  const raw = (baseUrl || DEFAULT_LLM_CONFIG.baseUrl).trim().replace(/\/+$/, '');
  if (raw.endsWith('/chat/completions')) {
    return raw;
  }
  return `${raw}/chat/completions`;
}

export function buildSummaryMessages({ title = '', bodyText = '' }) {
  const truncatedBody = (bodyText || '').slice(0, 6000);
  return [
    {
      role: 'system',
      content:
        'You are a concise reading assistant. Summarize the article in around 50 English words (40-60 words) so a reader can grasp the main idea before reading. Also provide a concise Chinese translation of that summary. Reply ONLY with valid JSON: {"en":"...","zh":"..."}.'
    },
    {
      role: 'user',
      content: `Title: ${title}\n\nArticle:\n${truncatedBody}`
    }
  ];
}

export function parseSummaryResponse(rawContent) {
  const text = (rawContent || '').trim();
  if (!text) return null;

  // Strip optional markdown code fences
  const cleaned = text
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed.en === 'string' && parsed.en.trim()) {
      return {
        en: parsed.en.trim(),
        zh: typeof parsed.zh === 'string' && parsed.zh.trim() ? parsed.zh.trim() : '暂无中文翻译'
      };
    }
  } catch {
    // Fallback to plain text if model didn't return strict JSON
  }

  return {
    en: cleaned,
    zh: '暂无中文翻译'
  };
}

export async function summarizeWithLLM({ title, bodyText, config, fetchImpl = fetch }) {
  const merged = { ...DEFAULT_LLM_CONFIG, ...(config || {}) };
  if (!merged.apiKey || !merged.apiKey.trim()) {
    throw new Error('Missing LLM API Key');
  }

  const endpoint = normalizeBaseUrl(merged.baseUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const res = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${merged.apiKey.trim()}`
      },
      body: JSON.stringify({
        model: (merged.model || DEFAULT_LLM_CONFIG.model).trim(),
        messages: buildSummaryMessages({ title, bodyText }),
        temperature: 0.3,
        max_tokens: 1024
      }),
      signal: controller.signal
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`LLM API ${res.status}: ${errText.slice(0, 160)}`);
    }

    const data = await res.json();
    const choice = data?.choices?.[0];
    const content = choice?.message?.content || '';
    const parsed = parseSummaryResponse(content);
    if (!parsed) {
      const finishReason = choice?.finish_reason ? ` (finish_reason: ${choice.finish_reason})` : '';
      throw new Error(`Empty LLM response${finishReason}`);
    }
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}
