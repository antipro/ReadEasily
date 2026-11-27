import { lookupWordsHybrid } from './dictionary.js';
import { DEFAULT_LLM_CONFIG, summarizeWithLLM } from './llm.js';
import { getCachedSummaryFromStore, putCachedSummaryInStore } from './summary-cache.js';
import { buildSyncPayload, readWordsFromSyncData } from './chrome-sync.js';
import { uploadVocabulariesToDrive, downloadVocabulariesFromDrive } from './drive-sync.js';

const DB_NAME = 'readeasily-db';
const STORE_NAME = 'dict';
const DICT_KEY = 'ecdict_v1';

let memoryDict = null;
let loadingPromise = null;
const onlineCache = new Map();

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readDictFromIdb() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(DICT_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function writeDictToIdb(data) {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(data, DICT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Non-fatal: in-memory dict still works
  }
}

async function ensureDictionaryLoaded() {
  if (memoryDict) return memoryDict;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const cached = await readDictFromIdb();
    if (cached) {
      memoryDict = cached;
      return memoryDict;
    }

    const url = chrome.runtime.getURL('data/ecdict.json');
    const res = await fetch(url);
    const json = await res.json();
    memoryDict = json;
    // Persist asynchronously in IndexedDB
    writeDictToIdb(json);
    return memoryDict;
  })();

  try {
    return await loadingPromise;
  } finally {
    loadingPromise = null;
  }
}

const MENU_ID = 'readeasily-manual-scan';

function registerContextMenu() {
  if (!chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU_ID,
      title: '📖 ReadEasily：提取本页核心生词',
      contexts: ['page', 'selection']
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  ensureDictionaryLoaded().catch(() => {});
  registerContextMenu();
});

chrome.runtime.onStartup.addListener(() => {
  registerContextMenu();
});

if (chrome.contextMenus) {
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID || !tab || !tab.id) return;
    chrome.tabs.sendMessage(
      tab.id,
      { type: 'RESCAN_PAGE', selectionText: info.selectionText || '' },
      () => {
        void chrome.runtime.lastError;
      }
    );
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || !message.type) return false;

  if (message.type === 'LOOKUP_WORDS') {
    (async () => {
      try {
        const ecdictMap = await ensureDictionaryLoaded();
        const entries = await lookupWordsHybrid(message.words || [], {
          ecdictMap,
          onlineCache
        });
        sendResponse({ ok: true, entries });
      } catch (err) {
        sendResponse({ ok: false, error: String(err) });
      }
    })();
    return true; // keep channel open for async response
  }

  if (message.type === 'SUMMARIZE_ARTICLE') {
    (async () => {
      try {
        const stored = await chrome.storage.local.get({
          llmConfig: DEFAULT_LLM_CONFIG,
          llmSummaryCache: {}
        });
        const config = { ...DEFAULT_LLM_CONFIG, ...(stored.llmConfig || {}) };
        if (!config.enabled || !config.apiKey) {
          sendResponse({ ok: false, disabled: true });
          return;
        }

        const targetUrl = message.url || message.title || '';
        const cached = getCachedSummaryFromStore(stored.llmSummaryCache, targetUrl, config.model);
        if (cached) {
          sendResponse({ ok: true, summary: cached, cached: true });
          return;
        }

        const summary = await summarizeWithLLM({
          title: message.title || '',
          bodyText: message.bodyText || '',
          config
        });

        const updatedCache = putCachedSummaryInStore(
          stored.llmSummaryCache,
          targetUrl,
          config.model,
          summary
        );
        await chrome.storage.local.set({ llmSummaryCache: updatedCache });

        sendResponse({ ok: true, summary, cached: false });
      } catch (err) {
        sendResponse({ ok: false, error: String(err.message || err) });
      }
    })();
    return true;
  }

  if (message.type === 'CHROME_SYNC_PUSH' || message.type === 'CHROME_SYNC_PULL') {
    (async () => {
      try {
        const localData = await chrome.storage.local.get({ masteredWords: [] });
        const localWords = localData.masteredWords || [];

        if (message.type === 'CHROME_SYNC_PUSH') {
          const payload = buildSyncPayload(localWords);
          await chrome.storage.sync.set(payload);
          sendResponse({ ok: true, count: localWords.length, updatedAt: payload.sync_vocab_meta.updatedAt });
        } else {
          const syncData = await chrome.storage.sync.get(null);
          const remoteWords = readWordsFromSyncData(syncData);
          const merged = [...new Set([...localWords, ...remoteWords])].sort();
          await chrome.storage.local.set({ masteredWords: merged });
          sendResponse({
            ok: true,
            count: merged.length,
            added: merged.length - localWords.length,
            updatedAt: syncData?.sync_vocab_meta?.updatedAt || ''
          });
        }
      } catch (err) {
        sendResponse({ ok: false, error: String(err.message || err) });
      }
    })();
    return true;
  }

  if (message.type === 'DRIVE_SYNC_UPLOAD' || message.type === 'DRIVE_SYNC_DOWNLOAD') {
    (async () => {
      try {
        const manifest = chrome.runtime.getManifest();
        if (!manifest.oauth2 || !manifest.oauth2.client_id) {
          sendResponse({
            ok: false,
            error: 'manifest.json 尚未配置 oauth2.client_id（请先在 Google Cloud 创建 Chrome 扩展 OAuth Client ID 并填入 manifest.json）'
          });
          return;
        }

        const accessToken = await new Promise((resolve, reject) => {
          chrome.identity.getAuthToken({ interactive: true }, (token) => {
            if (chrome.runtime.lastError || !token) {
              reject(new Error(chrome.runtime.lastError?.message || 'Google OAuth 授权失败'));
              return;
            }
            resolve(token);
          });
        });

        const stored = await chrome.storage.local.get({ masteredWords: [] });
        const localWords = stored.masteredWords || [];

        if (message.type === 'DRIVE_SYNC_UPLOAD') {
          await uploadVocabulariesToDrive({ accessToken, words: localWords });
          sendResponse({ ok: true, count: localWords.length });
        } else {
          const remoteWords = await downloadVocabulariesFromDrive({ accessToken });
          if (!remoteWords) {
            sendResponse({ ok: false, error: 'Google Drive 中未找到备份文件' });
            return;
          }
          const merged = [...new Set([...localWords, ...remoteWords])].sort();
          await chrome.storage.local.set({ masteredWords: merged });
          sendResponse({ ok: true, count: merged.length, added: merged.length - localWords.length });
        }
      } catch (err) {
        sendResponse({ ok: false, error: String(err.message || err) });
      }
    })();
    return true;
  }

  if (message.type === 'PING') {
    sendResponse({ ok: true });
    return false;
  }

  return false;
});
