document.addEventListener('DOMContentLoaded', () => {
  const toggleEnabled = document.getElementById('toggle-enabled');
  const masteredCount = document.getElementById('mastered-count');
  const btnRescan = document.getElementById('btn-rescan');
  const btnOpenOptions = document.getElementById('btn-open-options');
  const statusMsg = document.getElementById('status-msg');

  function showStatus(text) {
    statusMsg.textContent = text;
    setTimeout(() => {
      if (statusMsg.textContent === text) statusMsg.textContent = '';
    }, 1800);
  }

  function refreshState() {
    chrome.storage.local.get({ enabled: true, masteredWords: [] }, (res) => {
      toggleEnabled.checked = res.enabled !== false;
      masteredCount.textContent = String((res.masteredWords || []).length);
    });
  }

  function sendToActiveTab(message) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const tab = tabs && tabs[0];
      if (!tab || !tab.id) return;
      chrome.tabs.sendMessage(tab.id, message, () => {
        void chrome.runtime.lastError;
      });
    });
  }

  toggleEnabled.addEventListener('change', () => {
    const enabled = toggleEnabled.checked;
    chrome.storage.local.set({ enabled }, () => {
      sendToActiveTab({ type: 'TOGGLE_ENABLED', enabled });
      showStatus(enabled ? '已启用生词预习' : '已暂停生词预习');
    });
  });

  btnRescan.addEventListener('click', () => {
    sendToActiveTab({ type: 'RESCAN_PAGE' });
    showStatus('已触发重新扫描');
  });

  btnOpenOptions.addEventListener('click', () => {
    if (chrome.runtime.openOptionsPage) {
      chrome.runtime.openOptionsPage();
    } else {
      window.open(chrome.runtime.getURL('src/options/options.html'));
    }
  });

  refreshState();
});
