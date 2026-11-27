(function (global) {
  'use strict';

  const NOISE_SELECTOR = [
    'nav', 'aside', 'footer', 'header', 'script', 'style', 'noscript',
    'svg', 'code', 'pre', '[role="navigation"]', '[role="complementary"]',
    '[role="banner"]', '.sidebar', '.nav', '.menu', '.footer', '.header',
    '.related-posts', '.recommended', '#readeasily-host'
  ].join(',');

  function getCleanText(el) {
    if (!el) return '';
    const clone = el.cloneNode(true);
    const noisy = clone.querySelectorAll(NOISE_SELECTOR);
    for (const node of noisy) {
      node.remove();
    }
    return (clone.innerText || clone.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function extractFromSelectors(doc, selectors) {
    for (const sel of selectors) {
      const el = doc.querySelector(sel);
      if (el) {
        const text = getCleanText(el);
        if (text.length >= 120) {
          return { el, text };
        }
      }
    }
    return null;
  }

  function findLargestTextContainer(doc) {
    const candidates = doc.querySelectorAll('article, main, [role="main"], section, div');
    let bestEl = null;
    let bestScore = 0;

    for (const el of candidates) {
      if (el.closest(NOISE_SELECTOR)) continue;
      const paragraphs = el.querySelectorAll(':scope > p, :scope > div > p');
      if (paragraphs.length === 0 && el.tagName !== 'ARTICLE' && el.tagName !== 'MAIN') continue;

      let pTextLen = 0;
      for (const p of paragraphs) {
        pTextLen += (p.textContent || '').trim().length;
      }
      const totalLen = (el.textContent || '').trim().length;
      if (totalLen < 200) continue;

      // Prefer containers with high paragraph density and reasonable size
      const score = pTextLen * 1.5 + Math.min(totalLen, 15000) * 0.2;
      if (score > bestScore) {
        bestScore = score;
        bestEl = el;
      }
    }

    if (!bestEl) {
      bestEl = doc.body;
    }
    return { el: bestEl, text: getCleanText(bestEl) };
  }

  function getPageLanguage(doc) {
    if (!doc) return '';
    const htmlLang = doc.documentElement && doc.documentElement.lang;
    if (htmlLang && htmlLang.trim()) return htmlLang.trim();

    const metaLang = doc.querySelector(
      'meta[http-equiv="content-language" i], meta[name="language" i], meta[property="og:locale" i]'
    );
    return metaLang && metaLang.content ? metaLang.content.trim() : '';
  }

  function isEnglishDeclaredPage(doc) {
    const lang = getPageLanguage(doc);
    return /^en([_-]|$)/i.test(lang);
  }

  function computeEnglishRatio(text) {
    if (!text) return { enWords: 0, ratio: 0 };
    const enWords = (text.match(/\b[a-zA-Z]{2,}\b/g) || []).length;
    const allUnicodeLetters = (text.match(/\p{L}/gu) || []).length;
    const asciiLetters = (text.match(/[a-zA-Z]/g) || []).length;
    const nonAsciiLetters = Math.max(0, allUnicodeLetters - asciiLetters);
    const totalUnits = enWords + nonAsciiLetters;
    return {
      enWords,
      ratio: totalUnits > 0 ? enWords / totalUnits : 0
    };
  }

  function computeLinkDensity(el) {
    if (!el || typeof el.querySelectorAll !== 'function') return 0;
    const totalLen = (el.textContent || '').trim().length;
    if (totalLen === 0) return 1;
    let linkLen = 0;
    for (const a of el.querySelectorAll('a')) {
      if (a.closest && a.closest(NOISE_SELECTOR)) continue;
      linkLen += (a.textContent || '').trim().length;
    }
    return linkLen / totalLen;
  }

  function countLongParagraphs(el, minChars = 80) {
    if (!el || typeof el.querySelectorAll !== 'function') return 0;
    let count = 0;
    for (const p of el.querySelectorAll('p')) {
      if (p.closest && p.closest(NOISE_SELECTOR)) continue;
      if ((p.textContent || '').trim().length >= minChars) {
        count += 1;
      }
    }
    return count;
  }

  function isRootHomepagePath(pathname) {
    const p = (pathname || '/').toLowerCase();
    return p === '' || p === '/' || p === '/index.html' || p === '/home';
  }

  function hasMainArticleStructure(doc, locationObj, rootElement, isDedicatedPostSelector) {
    const pathname = (locationObj && locationObj.pathname) || '/';
    const isRootPath = isRootHomepagePath(pathname);
    const linkDensity = computeLinkDensity(rootElement);
    const longParagraphs = countLongParagraphs(rootElement, 80);
    const articleCount = typeof doc.querySelectorAll === 'function' ? doc.querySelectorAll('article').length : 0;

    // High link density is a strong signal of navigation/feed/index pages
    if (linkDensity > 0.32) return false;

    // Multiple <article> cards on generic pages usually means a feed or homepage
    if (!isDedicatedPostSelector && articleCount >= 3) return false;

    // If we fell back all the way to <body> or we're on a root "/" URL, require strong prose paragraphs
    if (isRootPath && !isDedicatedPostSelector) {
      return longParagraphs >= 3 && linkDensity <= 0.25;
    }

    if (rootElement === doc.body && !isDedicatedPostSelector) {
      return longParagraphs >= 3;
    }

    if (isDedicatedPostSelector) {
      return true;
    }

    return longParagraphs >= 2;
  }

  function extractMainContent(doc = document, locationObj = window.location) {
    const host = (locationObj && locationObj.hostname ? locationObj.hostname : '').toLowerCase();
    const pathname = (locationObj && locationObj.pathname ? locationObj.pathname : '/').toLowerCase();
    const titleEl = doc.querySelector('h1') || doc.querySelector('title');
    const title = titleEl ? (titleEl.textContent || '').trim() : (doc.title || '');
    const langIsEnglish = isEnglishDeclaredPage(doc);

    let result = null;
    let isDedicatedPostSelector = false;

    // 1. Reddit: only trigger on post detail pages (/comments/)
    if (host.includes('reddit.com')) {
      if (!pathname.includes('/comments/')) {
        return { title, bodyText: '', rootElement: doc.body, englishWordCount: 0, englishRatio: 0, isEnglishDeclared: langIsEnglish, isEnglishArticle: false };
      }
      result = extractFromSelectors(doc, [
        'shreddit-post [slot="text-body"]',
        'shreddit-post .md',
        '[data-test-id="post-content"]',
        '.expando .md',
        'shreddit-post'
      ]);
      if (result) isDedicatedPostSelector = true;
    }
    // 2. XDA Forums: only trigger on thread pages (/t/)
    else if (host.includes('xdaforums.com') || host.includes('xda-developers.com')) {
      if (!pathname.includes('/t/')) {
        return { title, bodyText: '', rootElement: doc.body, englishWordCount: 0, englishRatio: 0, isEnglishDeclared: langIsEnglish, isEnglishArticle: false };
      }
      result = extractFromSelectors(doc, [
        '.message--post .message-body .bbWrapper',
        '.js-post .bbWrapper',
        'article.message-body .bbWrapper',
        'article'
      ]);
      if (result) isDedicatedPostSelector = true;
    }
    // 3. YouTube: only trigger on /watch video pages
    if (host.includes('youtube.com')) {
      if (!pathname.startsWith('/watch')) {
        return { title, bodyText: '', rootElement: doc.body, englishWordCount: 0, englishRatio: 0, isEnglishDeclared: langIsEnglish, isEnglishArticle: false };
      }
      const ytTitleEl = doc.querySelector('h1.ytd-watch-metadata, #title h1, ytd-watch-metadata h1');
      const ytTitle = ytTitleEl ? (ytTitleEl.textContent || '').trim() : title;
      const parts = [];

      const descEl = doc.querySelector('#description-inline-expander, ytd-text-inline-expander, #description');
      if (descEl) parts.push(getCleanText(descEl));

      const transcriptEls = doc.querySelectorAll('ytd-transcript-segment-renderer .segment-text');
      if (transcriptEls.length > 0) {
        const transcriptText = Array.from(transcriptEls)
          .map((el) => (el.textContent || '').trim())
          .join(' ');
        parts.push(transcriptText);
      }

      const commentEls = doc.querySelectorAll('#comments #content-text');
      if (commentEls.length > 0) {
        const commentsText = Array.from(commentEls)
          .slice(0, 20)
          .map((el) => (el.textContent || '').trim())
          .join(' ');
        parts.push(commentsText);
      }

      const ytBody = parts.join(' ').trim();
      const ytRoot = doc.querySelector('#below, #primary-inner') || doc.body;
      const ytFullText = `${ytTitle} ${ytBody}`.trim();
      const ytMatches = ytFullText.match(/\b[a-zA-Z]{3,}\b/g) || [];
      const { ratio: ytRatio } = computeEnglishRatio(ytFullText);
      return {
        title: ytTitle,
        bodyText: ytBody || ytTitle,
        rootElement: ytRoot,
        englishWordCount: ytMatches.length,
        englishRatio: ytRatio,
        isEnglishDeclared: langIsEnglish,
        isEnglishArticle: langIsEnglish && ytRatio >= 0.9 && ytMatches.length >= 20
      };
    }

    // 4. Medium / Substack / Dev.to / GitHub
    if (host.includes('medium.com') || host.includes('substack.com')) {
      result = extractFromSelectors(doc, ['article', 'main', '.post-content']);
    } else if (host.includes('github.com')) {
      result = extractFromSelectors(doc, ['.markdown-body', 'article', 'main']);
      if (result) isDedicatedPostSelector = true;
    }

    // 5. Generic fallback
    if (!result) {
      result = extractFromSelectors(doc, [
        '.post-content',
        '.entry-content',
        '.article-content',
        'article',
        'main',
        '[role="main"]'
      ]);
    }

    if (!result) {
      result = findLargestTextContainer(doc);
    }

    const bodyText = result ? result.text : '';
    const rootElement = result ? result.el : doc.body;

    // Heuristic: require declared English page + main article structure + >=90% English vocabulary + enough prose
    const englishMatches = bodyText.match(/\b[a-zA-Z]{3,}\b/g) || [];
    const { ratio: englishRatio } = computeEnglishRatio(bodyText);
    const hasArticle = hasMainArticleStructure(doc, locationObj, rootElement, isDedicatedPostSelector);
    const isEnglishArticle = langIsEnglish && hasArticle && englishRatio >= 0.9 && englishMatches.length >= 60;

    return {
      title,
      bodyText,
      rootElement,
      englishWordCount: englishMatches.length,
      englishRatio,
      isEnglishDeclared: langIsEnglish,
      hasMainArticle: hasArticle,
      isEnglishArticle
    };
  }

  const api = {
    extractMainContent,
    getCleanText,
    getPageLanguage,
    isEnglishDeclaredPage,
    computeEnglishRatio,
    computeLinkDensity,
    countLongParagraphs,
    hasMainArticleStructure
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.ReadEasilyExtractor = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
