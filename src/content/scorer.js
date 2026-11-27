(function (global) {
  'use strict';

  const EXTRA_STOPWORDS = new Set([
    'about', 'above', 'after', 'again', 'against', 'almost', 'alone', 'along',
    'already', 'always', 'among', 'another', 'around', 'away', 'back', 'became',
    'become', 'becomes', 'before', 'began', 'begin', 'behind', 'being', 'below',
    'between', 'beyond', 'both', 'came', 'cannot', 'come', 'comes', 'could',
    'doing', 'done', 'down', 'during', 'each', 'either', 'else', 'enough',
    'even', 'ever', 'every', 'everyone', 'everything', 'few', 'first', 'following',
    'found', 'from', 'further', 'gave', 'getting', 'give', 'given', 'gives',
    'going', 'gone', 'good', 'great', 'had', 'has', 'have', 'having', 'here',
    'hers', 'herself', 'himself', 'however', 'into', 'itself', 'just', 'keep',
    'kept', 'know', 'known', 'knows', 'large', 'last', 'later', 'least', 'less',
    'like', 'likely', 'little', 'long', 'look', 'looking', 'looks', 'made',
    'make', 'makes', 'making', 'many', 'maybe', 'might', 'more', 'most', 'mostly',
    'much', 'must', 'myself', 'near', 'need', 'needs', 'never', 'next', 'none',
    'nothing', 'often', 'once', 'only', 'onto', 'other', 'others', 'otherwise',
    'ourselves', 'over', 'part', 'perhaps', 'place', 'point', 'possible', 'probably',
    'quite', 'rather', 'really', 'right', 'said', 'same', 'saying', 'says',
    'second', 'seem', 'seemed', 'seems', 'seen', 'several', 'shall', 'should',
    'show', 'shown', 'shows', 'since', 'small', 'some', 'someone', 'something',
    'sometimes', 'soon', 'still', 'such', 'sure', 'take', 'taken', 'takes',
    'taking', 'tell', 'than', 'that', 'their', 'theirs', 'them', 'themselves',
    'then', 'there', 'therefore', 'these', 'they', 'thing', 'things', 'think',
    'thinking', 'this', 'those', 'though', 'thought', 'three', 'through', 'thus',
    'time', 'times', 'today', 'together', 'told', 'took', 'toward', 'towards',
    'tried', 'tries', 'true', 'truly', 'trying', 'turn', 'under', 'until',
    'upon', 'used', 'using', 'usually', 'very', 'want', 'wanted', 'wants',
    'ways', 'well', 'went', 'were', 'what', 'whatever', 'when', 'where',
    'whether', 'which', 'while', 'white', 'whole', 'whom', 'whose', 'will',
    'with', 'within', 'without', 'work', 'working', 'works', 'world', 'would',
    'year', 'years', 'yesterday', 'your', 'yours', 'yourself', 'edit', 'update',
    'thread', 'comment', 'comments', 'post', 'posts', 'reply', 'thanks', 'thank'
  ]);

  /**
   * Generate candidate base forms (lemmas) for a lowercase English word.
   */
  function getCandidateLemmas(word) {
    const candidates = [word];
    const len = word.length;
    if (len < 4) return candidates;

    if (word.endsWith('ies') && len > 4) {
      candidates.push(word.slice(0, -3) + 'y');
    } else if (word.endsWith('ves') && len > 4) {
      candidates.push(word.slice(0, -3) + 'f', word.slice(0, -3) + 'fe');
    } else if (word.endsWith('es') && len > 4) {
      candidates.push(word.slice(0, -2), word.slice(0, -1));
    } else if (word.endsWith('s') && !word.endsWith('ss') && len > 3) {
      candidates.push(word.slice(0, -1));
    }

    if (word.endsWith('ied') && len > 4) {
      candidates.push(word.slice(0, -3) + 'y');
    } else if (word.endsWith('ed') && len > 4) {
      const stem = word.slice(0, -2);
      candidates.push(stem, word.slice(0, -1)); // e.g. deprecated -> deprecate
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        candidates.push(stem.slice(0, -1)); // e.g. stopped -> stop
      }
    }

    if (word.endsWith('ing') && len > 5) {
      const stem = word.slice(0, -3);
      candidates.push(stem, stem + 'e'); // e.g. deprecating -> deprecate
      if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        candidates.push(stem.slice(0, -1)); // e.g. bottlenecking / running -> run
      }
    }

    if (word.endsWith('ly') && len > 5) {
      const stem = word.slice(0, -2);
      candidates.push(stem);
      if (stem.endsWith('i')) {
        candidates.push(stem.slice(0, -1) + 'y');
      }
    }

    if (word.endsWith('er') && len > 4) {
      candidates.push(word.slice(0, -2), word.slice(0, -1));
    }
    if (word.endsWith('est') && len > 5) {
      candidates.push(word.slice(0, -3), word.slice(0, -2));
    }

    return [...new Set(candidates)];
  }

  function isKnownBasicWord(word, ngslSet, masteredSet) {
    const lemmas = getCandidateLemmas(word);
    for (const form of lemmas) {
      if (EXTRA_STOPWORDS.has(form)) return true;
      if (ngslSet && ngslSet.has(form)) return true;
      if (masteredSet && masteredSet.has(form)) return true;
    }
    return false;
  }

  function tokenize(text) {
    if (!text) return [];
    // Match pure alphabetic words of length 3..24 (skipping URLs/numbers)
    const cleaned = text.replace(/https?:\/\/\S+/gi, ' ');
    const matches = cleaned.match(/\b[a-zA-Z]{3,24}\b/g);
    if (!matches) return [];
    return matches.map((w) => w.toLowerCase());
  }

  /**
   * Pick canonical form for grouping inflections together.
   */
  function canonicalize(word, ngslSet) {
    const lemmas = getCandidateLemmas(word);
    // Prefer -e form for -ing/-ed if original ends in -ating/-ated etc., otherwise shortest reasonable stem
    if (lemmas.length === 1) return word;
    for (let i = 1; i < lemmas.length; i++) {
      const cand = lemmas[i];
      if (ngslSet && ngslSet.has(cand)) return cand;
    }
    // For -ed/-ing, prefer +e if stem ends in consonant+at/it/ut/iz/ur etc., else stem
    if (word.endsWith('ated') || word.endsWith('ating') || word.endsWith('ized') || word.endsWith('izing')) {
      return lemmas.find((c) => c.endsWith('e')) || lemmas[1];
    }
    return word;
  }

  /**
   * Simplified YAKE! + TF + Title-Weighting keyword/vocabulary extractor.
   *
   * @param {Object} params
   * @param {string} params.title
   * @param {string} params.bodyText
   * @param {Set<string>} params.ngslSet
   * @param {Set<string>} [params.masteredSet]
   * @param {number} [params.limit=12]
   * @returns {Array<{word: string, surfaceForm: string, score: number, tf: number, inTitle: boolean}>}
   */
  function extractCoreVocabulary({ title = '', bodyText = '', ngslSet, masteredSet = new Set(), limit = 12 }) {
    const bodyTokens = tokenize(bodyText);
    if (bodyTokens.length === 0) return [];

    const titleTokens = new Set(tokenize(title));
    const totalTokens = bodyTokens.length;

    // Build stats per canonical group
    const stats = new Map();

    for (let i = 0; i < totalTokens; i++) {
      const raw = bodyTokens[i];
      if (isKnownBasicWord(raw, ngslSet, masteredSet)) continue;

      const canonical = canonicalize(raw, ngslSet);
      if (isKnownBasicWord(canonical, ngslSet, masteredSet)) continue;

      let entry = stats.get(canonical);
      if (!entry) {
        entry = {
          word: canonical,
          surfaceCounts: new Map(),
          tf: 0,
          firstIndex: i,
          neighbors: new Set(),
          inTitle: titleTokens.has(raw) || titleTokens.has(canonical)
        };
        stats.set(canonical, entry);
      }

      entry.tf += 1;
      entry.surfaceCounts.set(raw, (entry.surfaceCounts.get(raw) || 0) + 1);
      if (i > 0) entry.neighbors.add(bodyTokens[i - 1]);
      if (i + 1 < totalTokens) entry.neighbors.add(bodyTokens[i + 1]);
    }

    const results = [];
    for (const entry of stats.values()) {
      // Pick most frequent surface form (for accurate [定位] highlighting in the DOM)
      let bestSurface = entry.word;
      let bestSurfaceCount = -1;
      for (const [surf, cnt] of entry.surfaceCounts.entries()) {
        if (cnt > bestSurfaceCount) {
          bestSurfaceCount = cnt;
          bestSurface = surf;
        }
      }

      // YAKE-inspired scoring:
      // - TF (log-dampened so one repeated word doesn't dominate everything)
      // - Title boost (2.5x)
      // - Early position boost (up to 1.3x)
      // - Neighbor diversity (content words appear in varied contexts)
      // - Length factor (longer words >= 6 chars tend to be domain/academic vocabulary)
      const tfScore = 1 + Math.log2(entry.tf);
      const titleBoost = entry.inTitle ? 2.5 : 1.0;
      const posBoost = 1 + 0.3 * (1 - entry.firstIndex / totalTokens);
      const dispersionBoost = 1 + Math.min(0.6, entry.neighbors.size * 0.08);
      const lengthBoost = Math.min(1.45, 0.85 + entry.word.length / 16);

      const score = Number((tfScore * titleBoost * posBoost * dispersionBoost * lengthBoost).toFixed(4));

      results.push({
        word: entry.word,
        surfaceForm: bestSurface,
        score,
        tf: entry.tf,
        inTitle: entry.inTitle
      });
    }

    results.sort((a, b) => b.score - a.score || b.tf - a.tf || a.word.localeCompare(b.word));
    return results.slice(0, limit);
  }

  const api = {
    EXTRA_STOPWORDS,
    getCandidateLemmas,
    isKnownBasicWord,
    tokenize,
    extractCoreVocabulary
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.ReadEasilyScorer = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
