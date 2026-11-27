(function () {
  'use strict';

  const DISPLAY_LIMIT = 12;
  const CANDIDATE_POOL_LIMIT = 24;

  let ngslSetCache = null;
  let lastUrl = location.href;
  let scanTimer = null;

  async function loadNgslSet() {
    if (ngslSetCache) return ngslSetCache;
    const url = chrome.runtime.getURL('data/ngsl.json');
    const res = await fetch(url);
    const list = await res.json();
    ngslSetCache = new Set(list);
    return ngslSetCache;
  }

  async function getStorageState() {
    return new Promise((resolve) => {
      chrome.storage.local.get({ enabled: true, masteredWords: [], llmConfig: {} }, (res) => {
        const llm = res.llmConfig || {};
        resolve({
          enabled: res.enabled !== false,
          masteredSet: new Set((res.masteredWords || []).map((w) => String(w).toLowerCase())),
          llmEnabled: Boolean(llm.enabled && llm.apiKey && String(llm.apiKey).trim())
        });
      });
    });
  }

  function addMasteredWord(word) {
    const clean = String(word || '').trim().toLowerCase();
    if (!clean) return;
    chrome.storage.local.get({ masteredWords: [] }, (res) => {
      const set = new Set((res.masteredWords || []).map((w) => String(w).toLowerCase()));
      set.add(clean);
      chrome.storage.local.set({ masteredWords: [...set] });
    });
  }

  function lookupWords(words) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'LOOKUP_WORDS', words }, (res) => {
        if (chrome.runtime.lastError || !res || !res.ok) {
          resolve([]);
          return;
        }
        resolve(res.entries || []);
      });
    });
  }

  function requestArticleSummary(title, bodyText) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { type: 'SUMMARIZE_ARTICLE', url: location.href, title, bodyText },
        (res) => {
          if (chrome.runtime.lastError) {
            resolve({ ok: false, error: chrome.runtime.lastError.message });
            return;
          }
          resolve(res || { ok: false, error: 'No response' });
        }
      );
    });
  }

  async function runScan(force = false, selectionText = '') {
    const { enabled, masteredSet, llmEnabled } = await getStorageState();
    if (!force && !enabled) {
      window.ReadEasilyUI.removeFloatingCard();
      return;
    }

    const extracted = window.ReadEasilyExtractor.extractMainContent(document, window.location);
    if (!force && !extracted.isEnglishArticle) {
      window.ReadEasilyUI.removeFloatingCard();
      return;
    }

    const targetBodyText = selectionText && selectionText.trim().length >= 30
      ? selectionText.trim()
      : extracted.bodyText;

    const ngslSet = await loadNgslSet();
    const candidates = window.ReadEasilyScorer.extractCoreVocabulary({
      title: extracted.title,
      bodyText: targetBodyText,
      ngslSet,
      masteredSet,
      limit: CANDIDATE_POOL_LIMIT
    });

    if (candidates.length === 0) {
      window.ReadEasilyUI.removeFloatingCard();
      return;
    }

    const resolved = await lookupWords(candidates);
    const initialEntries = resolved.slice(0, DISPLAY_LIMIT);
    const reservePool = resolved.slice(DISPLAY_LIMIT);

    if (initialEntries.length === 0) {
      window.ReadEasilyUI.removeFloatingCard();
      return;
    }

    const cardCtrl = window.ReadEasilyUI.renderFloatingCard({
      entries: initialEntries,
      onLocate(entry) {
        return window.ReadEasilyHighlighter.locateAndHighlightWord(
          extracted.rootElement,
          [entry.surfaceForm, entry.word, entry.queriedWord]
        );
      },
      onMaster(entry) {
        addMasteredWord(entry.word);
        if (entry.queriedWord && entry.queriedWord !== entry.word) {
          addMasteredWord(entry.queriedWord);
        }
        return reservePool.shift() || null;
      }
    });

    if (cardCtrl && llmEnabled) {
      cardCtrl.setSummary({ status: 'loading' });
      const summaryRes = await requestArticleSummary(extracted.title, targetBodyText);
      if (summaryRes.ok && summaryRes.summary) {
        cardCtrl.setSummary({ status: 'ready', ...summaryRes.summary });
      } else if (!summaryRes.disabled) {
        cardCtrl.setSummary({ status: 'error', error: summaryRes.error || '简介生成失败' });
      } else {
        cardCtrl.setSummary(null);
      }
    }
  }

  function scheduleScan(delayMs = 500) {
    if (scanTimer) clearTimeout(scanTimer);
    scanTimer = setTimeout(() => {
      runScan(false).catch(() => {});
    }, delayMs);
  }

  // Listen for popup actions
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return false;
    if (message.type === 'RESCAN_PAGE') {
      runScan(true, message.selectionText || '').then(() => sendResponse({ ok: true }));
      return true;
    }
    if (message.type === 'TOGGLE_ENABLED') {
      if (message.enabled) {
        runScan(false).then(() => sendResponse({ ok: true }));
      } else {
        window.ReadEasilyUI.removeFloatingCard();
        sendResponse({ ok: true });
      }
      return true;
    }
    return false;
  });

  // Handle SPA navigation (Reddit, Medium, GitHub, YouTube, etc.)
  const urlObserver = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      scheduleScan(900);
    }
  });
  urlObserver.observe(document.documentElement, { childList: true, subtree: true });

  window.addEventListener('yt-navigate-finish', () => {
    lastUrl = location.href;
    scheduleScan(1200);
  });

  // Initial scan
  scheduleScan(300);
})();
