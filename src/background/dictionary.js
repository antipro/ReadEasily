/**
 * Hybrid Dictionary Lookup (Option 3):
 * 1. Local ECDICT lookup (exact match + simple lemma fallback)
 * 2. Online fallback: dictionaryapi.dev (EN + phonetic) + MyMemory (ZH)
 */

function getLookupCandidates(word) {
  const w = (word || '').trim().toLowerCase();
  if (!w) return [];
  const candidates = [w];
  const len = w.length;

  if (len >= 4) {
    if (w.endsWith('ies')) candidates.push(w.slice(0, -3) + 'y');
    else if (w.endsWith('es')) candidates.push(w.slice(0, -2), w.slice(0, -1));
    else if (w.endsWith('s') && !w.endsWith('ss')) candidates.push(w.slice(0, -1));

    if (w.endsWith('ied')) candidates.push(w.slice(0, -3) + 'y');
    else if (w.endsWith('ed')) {
      const stem = w.slice(0, -2);
      candidates.push(stem, w.slice(0, -1));
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        candidates.push(stem.slice(0, -1));
      }
    }

    if (w.endsWith('ing') && len >= 5) {
      const stem = w.slice(0, -3);
      candidates.push(stem, stem + 'e');
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        candidates.push(stem.slice(0, -1));
      }
    }

    if (w.endsWith('ly') && len >= 5) {
      candidates.push(w.slice(0, -2));
    }
  }

  return [...new Set(candidates)];
}

export function lookupLocal(word, ecdictMap) {
  if (!ecdictMap) return null;
  const candidates = getLookupCandidates(word);
  for (const cand of candidates) {
    const entry = ecdictMap[cand];
    if (entry) {
      // entry format: [phonetic, en, zh]
      return {
        word: cand,
        queriedWord: word,
        phonetic: entry[0] ? `/${entry[0].replace(/^\/|\/$/g, '')}/` : '',
        en: entry[1] || '',
        zh: entry[2] || '',
        source: 'ecdict'
      };
    }
  }
  return null;
}

async function fetchWithTimeout(url, fetchImpl, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function lookupOnline(word, fetchImpl = fetch) {
  const clean = encodeURIComponent(word.toLowerCase());
  const dictUrl = `https://api.dictionaryapi.dev/api/v2/entries/en/${clean}`;
  const zhUrl = `https://api.mymemory.translated.net/get?q=${clean}&langpair=en|zh-CN`;

  const [dictRes, zhRes] = await Promise.allSettled([
    fetchWithTimeout(dictUrl, fetchImpl),
    fetchWithTimeout(zhUrl, fetchImpl)
  ]);

  let phonetic = '';
  let en = '';
  if (dictRes.status === 'fulfilled' && Array.isArray(dictRes.value) && dictRes.value[0]) {
    const item = dictRes.value[0];
    phonetic = item.phonetic || (item.phonetics && item.phonetics.find((p) => p.text)?.text) || '';
    const meanings = item.meanings || [];
    const defs = [];
    for (const m of meanings.slice(0, 2)) {
      const pos = m.partOfSpeech ? `${m.partOfSpeech}. ` : '';
      const def = m.definitions && m.definitions[0] ? m.definitions[0].definition : '';
      if (def) defs.push(`${pos}${def}`);
    }
    en = defs.join('; ');
    if (en.length > 180) en = en.slice(0, 179).trimEnd() + '…';
  }

  let zh = '';
  if (zhRes.status === 'fulfilled' && zhRes.value && zhRes.value.responseData) {
    const translated = (zhRes.value.responseData.translatedText || '').trim();
    if (translated && translated.toLowerCase() !== word.toLowerCase()) {
      zh = translated;
    }
  }

  if (!en && !zh) {
    return null;
  }

  return {
    word: word.toLowerCase(),
    queriedWord: word,
    phonetic: phonetic ? `/${phonetic.replace(/^\/|\/$/g, '')}/` : '',
    en: en || 'No English definition found.',
    zh: zh || '暂无中文释义',
    source: 'online'
  };
}

export async function lookupWordsHybrid(words, { ecdictMap, onlineCache = new Map(), fetchImpl = fetch }) {
  const results = await Promise.all(
    words.map(async (item) => {
      const word = typeof item === 'string' ? item : item.word;
      const surfaceForm = typeof item === 'string' ? item : (item.surfaceForm || item.word);

      // 1. Try local ECDICT first
      const local = lookupLocal(word, ecdictMap) || (surfaceForm !== word ? lookupLocal(surfaceForm, ecdictMap) : null);
      if (local) {
        return {
          ...local,
          surfaceForm,
          score: item.score || 0
        };
      }

      // 2. Check online cache
      const key = word.toLowerCase();
      if (onlineCache.has(key)) {
        const cached = onlineCache.get(key);
        return cached ? { ...cached, surfaceForm, score: item.score || 0 } : null;
      }

      // 3. Online fallback
      const online = await lookupOnline(key, fetchImpl);
      if (online) {
        onlineCache.set(key, online);
        return {
          ...online,
          surfaceForm,
          score: item.score || 0
        };
      }

      onlineCache.set(key, null);
      return null;
    })
  );

  return results.filter(Boolean);
}
