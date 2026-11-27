document.addEventListener('DOMContentLoaded', () => {
  const optEnabled = document.getElementById('opt-enabled');
  const vocabCount = document.getElementById('vocab-count');
  const vocabSearch = document.getElementById('vocab-search');
  const vocabList = document.getElementById('vocab-list');
  const btnExportJson = document.getElementById('btn-export-json');
  const btnImportJson = document.getElementById('btn-import-json');
  const importFileInput = document.getElementById('import-file-input');
  const btnClearVocab = document.getElementById('btn-clear-vocab');

  const llmEnabled = document.getElementById('llm-enabled');
  const llmBaseUrl = document.getElementById('llm-base-url');
  const llmModel = document.getElementById('llm-model');
  const llmApiKey = document.getElementById('llm-api-key');
  const btnSaveLlm = document.getElementById('btn-save-llm');

  const syncLastTime = document.getElementById('sync-last-time');
  const btnChromeSyncPush = document.getElementById('btn-chrome-sync-push');
  const btnChromeSyncPull = document.getElementById('btn-chrome-sync-pull');
  const btnDriveUpload = document.getElementById('btn-drive-upload');
  const btnDriveDownload = document.getElementById('btn-drive-download');
  const toast = document.getElementById('toast');

  const DEFAULT_LLM = {
    enabled: false,
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    apiKey: ''
  };

  let allWords = [];
  let toastTimer = null;

  function showToast(text, isError = false) {
    toast.textContent = text;
    toast.classList.toggle('error', isError);
    toast.classList.add('visible');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('visible');
    }, 2400);
  }

  function renderVocabChips() {
    const q = vocabSearch.value.trim().toLowerCase();
    vocabCount.textContent = String(allWords.length);

    if (!q) {
      vocabList.innerHTML = `<span class="muted">为避免词库过多影响性能，默认隐藏列表；请使用上方搜索框查找或移除特定词汇。</span>`;
      return;
    }

    const filtered = allWords.filter((w) => w.toLowerCase().includes(q));
    if (filtered.length === 0) {
      vocabList.innerHTML = `<span class="muted">没有匹配 "${q}" 的词汇</span>`;
      return;
    }

    vocabList.innerHTML = filtered
      .slice(0, 50)
      .map(
        (w) =>
          `<span class="vocab-chip"><span>${w}</span><button type="button" data-word="${w}" title="移出已掌握词库">×</button></span>`
      )
      .join('');

    vocabList.querySelectorAll('button[data-word]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-word');
        allWords = allWords.filter((w) => w !== target);
        chrome.storage.local.set({ masteredWords: allWords }, () => {
          renderVocabChips();
          showToast(`已移除 "${target}"`);
        });
      });
    });
  }

  function loadState() {
    chrome.storage.local.get(
      {
        enabled: true,
        masteredWords: [],
        llmConfig: DEFAULT_LLM,
        lastChromeSyncAt: ''
      },
      (res) => {
        optEnabled.checked = res.enabled !== false;
        allWords = [...(res.masteredWords || [])].sort();
        renderVocabChips();

        const llm = { ...DEFAULT_LLM, ...(res.llmConfig || {}) };
        llmEnabled.checked = Boolean(llm.enabled);
        llmBaseUrl.value = llm.baseUrl || DEFAULT_LLM.baseUrl;
        llmModel.value = llm.model || DEFAULT_LLM.model;
        llmApiKey.value = llm.apiKey || '';

        if (res.lastChromeSyncAt) {
          syncLastTime.textContent = `上次同步：${new Date(res.lastChromeSyncAt).toLocaleString()}`;
        }
      }
    );
  }

  optEnabled.addEventListener('change', () => {
    chrome.storage.local.set({ enabled: optEnabled.checked }, () => {
      showToast(optEnabled.checked ? '已启用自动生词预习' : '已暂停自动生词预习');
    });
  });

  vocabSearch.addEventListener('input', renderVocabChips);

  btnExportJson.addEventListener('click', () => {
    const blob = new Blob(
      [JSON.stringify({ app: 'ReadEasily', exportedAt: new Date().toISOString(), count: allWords.length, masteredWords: allWords }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'readeasily-vocabularies.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast(`已导出 ${allWords.length} 个词汇`);
  });

  btnImportJson.addEventListener('click', () => {
    importFileInput.click();
  });

  importFileInput.addEventListener('change', async () => {
    const file = importFileInput.files && importFileInput.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const imported = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.masteredWords)
        ? parsed.masteredWords
        : null;
      if (!imported) {
        showToast('JSON 格式无效，需要 masteredWords 数组', true);
        return;
      }
      const merged = [...new Set([...allWords, ...imported.map((w) => String(w).trim().toLowerCase()).filter(Boolean)])].sort();
      allWords = merged;
      chrome.storage.local.set({ masteredWords: merged }, () => {
        renderVocabChips();
        showToast(`导入成功，当前共 ${merged.length} 个词汇`);
      });
    } catch {
      showToast('解析 JSON 文件失败', true);
    } finally {
      importFileInput.value = '';
    }
  });

  btnClearVocab.addEventListener('click', () => {
    if (!confirm('确定要清空所有已掌握词汇吗？')) return;
    allWords = [];
    chrome.storage.local.set({ masteredWords: [] }, () => {
      renderVocabChips();
      showToast('已清空已掌握词库');
    });
  });

  document.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      llmBaseUrl.value = btn.getAttribute('data-url') || '';
      llmModel.value = btn.getAttribute('data-model') || '';
    });
  });

  btnSaveLlm.addEventListener('click', () => {
    const baseUrl = llmBaseUrl.value.trim() || DEFAULT_LLM.baseUrl;
    let model = llmModel.value.trim() || DEFAULT_LLM.model;
    if (baseUrl.toLowerCase().includes('deepseek.com') && model === 'gpt-4o-mini') {
      model = 'deepseek-chat';
      llmModel.value = model;
    }
    const llmConfig = {
      enabled: llmEnabled.checked,
      baseUrl,
      model,
      apiKey: llmApiKey.value.trim()
    };
    chrome.storage.local.set({ llmConfig }, () => {
      showToast('已保存 AI 简介设置');
    });
  });

  function runChromeSync(type) {
    showToast('正在同步…');
    chrome.runtime.sendMessage({ type }, (res) => {
      if (chrome.runtime.lastError) {
        showToast(chrome.runtime.lastError.message, true);
        return;
      }
      if (!res || !res.ok) {
        showToast((res && res.error) || '同步失败', true);
        return;
      }
      const nowIso = new Date().toISOString();
      chrome.storage.local.set({ lastChromeSyncAt: nowIso }, () => {
        loadState();
        showToast(
          type === 'CHROME_SYNC_PUSH'
            ? `已同步 ${res.count} 个词汇到 Chrome 账号`
            : `已合并恢复，共 ${res.count} 个词汇（新增 ${res.added || 0} 个）`
        );
      });
    });
  }

  btnChromeSyncPush.addEventListener('click', () => runChromeSync('CHROME_SYNC_PUSH'));
  btnChromeSyncPull.addEventListener('click', () => runChromeSync('CHROME_SYNC_PULL'));

  function runDriveSync(type) {
    showToast('正在打开 Google OAuth 登录…');
    chrome.runtime.sendMessage({ type }, (res) => {
      if (chrome.runtime.lastError) {
        showToast(chrome.runtime.lastError.message, true);
        return;
      }
      if (!res || !res.ok) {
        showToast((res && res.error) || 'Google Drive 同步失败', true);
        return;
      }
      const nowIso = new Date().toISOString();
      chrome.storage.local.set({ lastChromeSyncAt: nowIso }, () => {
        loadState();
        showToast(
          type === 'DRIVE_SYNC_UPLOAD'
            ? `已保存 ${res.count} 个词汇到 Google Drive`
            : `已从 Google Drive 合并，共 ${res.count} 个词汇`
        );
      });
    });
  }

  btnDriveUpload.addEventListener('click', () => runDriveSync('DRIVE_SYNC_UPLOAD'));
  btnDriveDownload.addEventListener('click', () => runDriveSync('DRIVE_SYNC_DOWNLOAD'));

  loadState();
});
