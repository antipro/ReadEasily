(function (global) {
  'use strict';

  const HOST_ID = 'readeasily-host';

  function createStyles() {
    return `
      :host {
        all: initial;
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 2147483647;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
        color: #1e293b;
        line-height: 1.5;
      }

      * {
        box-sizing: border-box;
      }

      .card {
        width: 320px;
        max-height: calc(100vh - 48px);
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        box-shadow: 0 12px 32px rgba(15, 23, 42, 0.14), 0 2px 6px rgba(15, 23, 42, 0.06);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        font-size: 13px;
      }

      .card.hidden {
        display: none;
      }

      .header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        background: #f8fafc;
        border-bottom: 1px solid #e2e8f0;
        user-select: none;
      }

      .title {
        font-weight: 600;
        font-size: 13.5px;
        color: #0f172a;
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .btn-collapse {
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        color: #475569;
        font-size: 12px;
        padding: 2px 8px;
        cursor: pointer;
        transition: background 0.15s, color 0.15s;
      }

      .btn-collapse:hover {
        background: #f1f5f9;
        color: #0f172a;
      }

      .list {
        overflow-y: auto;
        padding: 0;
        margin: 0;
      }

      .item {
        padding: 11px 14px;
        border-bottom: 1px solid #f1f5f9;
      }

      .item:last-child {
        border-bottom: none;
      }

      .item-top {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 6px;
        margin-bottom: 4px;
      }

      .word-group {
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        gap: 6px;
        min-width: 0;
      }

      .index {
        color: #94a3b8;
        font-size: 12px;
        font-weight: 500;
      }

      .word {
        font-weight: 700;
        font-size: 14px;
        color: #1e1b4b;
      }

      .phonetic {
        font-size: 12px;
        color: #64748b;
        font-family: "Lucida Sans Unicode", "Arial Unicode MS", sans-serif;
      }

      .badge-online {
        font-size: 10px;
        color: #4f46e5;
        background: #eef2ff;
        padding: 1px 5px;
        border-radius: 4px;
      }

      .actions {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }

      .btn-mini {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 5px;
        color: #475569;
        font-size: 11px;
        padding: 2px 6px;
        cursor: pointer;
        transition: all 0.15s;
      }

      .btn-mini:hover {
        background: #eef2ff;
        border-color: #c7d2fe;
        color: #3730a3;
      }

      .btn-master {
        color: #15803d;
        font-weight: 700;
      }

      .btn-master:hover {
        background: #dcfce7;
        border-color: #86efac;
        color: #166534;
      }

      .en-def {
        color: #334155;
        font-size: 12.5px;
        line-height: 1.45;
        margin-bottom: 6px;
      }

      .en-label {
        font-weight: 600;
        color: #64748b;
        font-size: 11px;
        margin-right: 4px;
      }

      details.zh-details {
        font-size: 12.5px;
        color: #475569;
      }

      details.zh-details summary {
        cursor: pointer;
        color: #6366f1;
        font-size: 12px;
        user-select: none;
        outline: none;
      }

      details.zh-details summary:hover {
        text-decoration: underline;
      }

      .zh-body {
        margin-top: 4px;
        padding: 5px 8px;
        background: #f8fafc;
        border-radius: 6px;
        color: #1e293b;
        line-height: 1.45;
      }

      .pill {
        display: none;
        align-items: center;
        gap: 6px;
        background: #ffffff;
        border: 1px solid #cbd5e1;
        border-radius: 999px;
        padding: 7px 14px;
        box-shadow: 0 6px 18px rgba(15, 23, 42, 0.12);
        cursor: pointer;
        font-size: 13px;
        font-weight: 600;
        color: #1e1b4b;
        user-select: none;
      }

      .pill.visible {
        display: inline-flex;
      }

      .pill:hover {
        background: #f8fafc;
        border-color: #94a3b8;
      }

      .empty {
        padding: 20px 14px;
        text-align: center;
        color: #64748b;
        font-size: 12.5px;
      }

      .summary-box {
        padding: 10px 14px;
        background: #f5f3ff;
        border-bottom: 1px solid #e0e7ff;
      }

      .summary-title {
        font-size: 11.5px;
        font-weight: 700;
        color: #4338ca;
        margin-bottom: 4px;
      }

      .summary-en {
        font-size: 12.5px;
        color: #1e293b;
        line-height: 1.5;
        margin-bottom: 6px;
      }

      .summary-status {
        font-size: 12px;
        color: #64748b;
        font-style: italic;
      }

      .summary-error {
        font-size: 11.5px;
        color: #b91c1c;
      }
    `;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function removeFloatingCard() {
    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();
  }

  function renderFloatingCard({ entries, onLocate, onMaster }) {
    removeFloatingCard();
    if (!entries || entries.length === 0) return null;

    const host = document.createElement('div');
    host.id = HOST_ID;
    const shadow = host.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = createStyles();
    shadow.appendChild(styleEl);

    const wrapper = document.createElement('div');
    shadow.appendChild(wrapper);

    let currentEntries = [...entries];
    let currentSummary = null; // null | { status: 'loading' | 'ready' | 'error', en?: string, zh?: string, error?: string }
    let collapsed = false;

    function renderSummaryBlock() {
      if (!currentSummary) return '';
      if (currentSummary.status === 'loading') {
        return `
          <div class="summary-box">
            <div class="summary-title">📝 本文简介 (AI 提炼中…)</div>
            <div class="summary-status">正在生成约 50 词英文简介…</div>
          </div>
        `;
      }
      if (currentSummary.status === 'error') {
        return `
          <div class="summary-box">
            <div class="summary-title">📝 本文简介</div>
            <div class="summary-error">${escapeHtml(currentSummary.error || '生成失败')}</div>
          </div>
        `;
      }
      return `
        <div class="summary-box">
          <div class="summary-title">📝 本文简介 (~50词)</div>
          <div class="summary-en">${escapeHtml(currentSummary.en)}</div>
          <details class="zh-details">
            <summary>中文翻译 (点击展开)</summary>
            <div class="zh-body">${escapeHtml(currentSummary.zh)}</div>
          </details>
        </div>
      `;
    }

    function render() {
      const count = currentEntries.length;
      wrapper.innerHTML = `
        <button class="pill ${collapsed ? 'visible' : ''}" type="button" title="展开本帖核心词汇">
          📖 核心词汇 (${count})
        </button>
        <div class="card ${collapsed ? 'hidden' : ''}">
          <div class="header">
            <span class="title">📖 本帖核心词汇 (${count})</span>
            <button class="btn-collapse" type="button">收起</button>
          </div>
          <div class="list">
            ${renderSummaryBlock()}
            ${
              count === 0
                ? '<div class="empty">本帖核心生词已全部标记掌握 🎉</div>'
                : currentEntries
                    .map(
                      (item, idx) => `
                <div class="item" data-word="${escapeHtml(item.word)}">
                  <div class="item-top">
                    <div class="word-group">
                      <span class="index">${idx + 1}.</span>
                      <span class="word">${escapeHtml(item.word)}</span>
                      ${item.phonetic ? `<span class="phonetic">${escapeHtml(item.phonetic)}</span>` : ''}
                      ${item.source === 'online' ? '<span class="badge-online" title="在线词典兜底">在线</span>' : ''}
                    </div>
                    <div class="actions">
                      <button class="btn-mini btn-locate" type="button" title="定位到文中首次出现位置">定位</button>
                      <button class="btn-mini btn-master" type="button" title="标记为已掌握，以后不再提示">✓</button>
                    </div>
                  </div>
                  <div class="en-def"><span class="en-label">EN:</span>${escapeHtml(item.en)}</div>
                  <details class="zh-details">
                    <summary>中文释义 (点击展开)</summary>
                    <div class="zh-body">${escapeHtml(item.zh)}</div>
                  </details>
                </div>
              `
                    )
                    .join('')
            }
          </div>
        </div>
      `;

      const pillBtn = wrapper.querySelector('.pill');
      const collapseBtn = wrapper.querySelector('.btn-collapse');

      pillBtn.addEventListener('click', () => {
        collapsed = false;
        render();
      });

      collapseBtn.addEventListener('click', () => {
        collapsed = true;
        render();
      });

      wrapper.querySelectorAll('.item').forEach((itemEl, idx) => {
        const entry = currentEntries[idx];
        const locateBtn = itemEl.querySelector('.btn-locate');
        const masterBtn = itemEl.querySelector('.btn-master');

        locateBtn.addEventListener('click', () => {
          const ok = onLocate ? onLocate(entry) : false;
          if (!ok) {
            const orig = locateBtn.textContent;
            locateBtn.textContent = '未找到';
            setTimeout(() => {
              locateBtn.textContent = orig;
            }, 1200);
          }
        });

        masterBtn.addEventListener('click', () => {
          currentEntries = currentEntries.filter((e) => e.word !== entry.word);
          if (onMaster) {
            const replacement = onMaster(entry);
            if (replacement) {
              currentEntries.push(replacement);
            }
          }
          render();
        });
      });
    }

    render();
    (document.body || document.documentElement).appendChild(host);
    return {
      host,
      setSummary(summaryState) {
        currentSummary = summaryState;
        render();
      }
    };
  }

  const api = { renderFloatingCard, removeFloatingCard };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.ReadEasilyUI = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
