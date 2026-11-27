(function (global) {
  'use strict';

  const STYLE_ID = 'readeasily-highlight-style';

  function ensureHighlightStyle(doc) {
    if (doc.getElementById(STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      @keyframes readeasilyBreathe {
        0% { background-color: rgba(254, 240, 138, 0.2); box-shadow: 0 0 0 2px rgba(250, 204, 21, 0.15); }
        35% { background-color: rgba(254, 240, 138, 0.95); box-shadow: 0 0 0 4px rgba(250, 204, 21, 0.45); }
        70% { background-color: rgba(254, 240, 138, 0.85); box-shadow: 0 0 0 3px rgba(250, 204, 21, 0.35); }
        100% { background-color: rgba(254, 240, 138, 0); box-shadow: 0 0 0 0 rgba(250, 204, 21, 0); }
      }
      .readeasily-pulse-highlight {
        border-radius: 3px;
        padding: 0 2px;
        animation: readeasilyBreathe 2s ease-in-out forwards;
      }
    `;
    (doc.head || doc.documentElement).appendChild(style);
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function locateAndHighlightWord(rootElement, variants) {
    const doc = (rootElement && rootElement.ownerDocument) || document;
    const targetRoot = rootElement || doc.body;
    if (!targetRoot) return false;

    const cleanVariants = [...new Set((variants || []).filter(Boolean).map((v) => v.trim()))];
    if (cleanVariants.length === 0) return false;

    const pattern = new RegExp(`\\b(${cleanVariants.map(escapeRegex).join('|')})\\b`, 'i');

    const walker = doc.createTreeWalker(targetRoot, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        const tag = parent.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA' || tag === 'INPUT') {
          return NodeFilter.FILTER_REJECT;
        }
        if (parent.closest('#readeasily-host')) return NodeFilter.FILTER_REJECT;
        // Skip invisible elements
        if (parent.offsetParent === null && getComputedStyle(parent).position !== 'fixed') {
          return NodeFilter.FILTER_REJECT;
        }
        return pattern.test(node.nodeValue) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });

    const matchNode = walker.nextNode();
    if (!matchNode) return false;

    const match = pattern.exec(matchNode.nodeValue);
    if (!match) return false;

    ensureHighlightStyle(doc);

    const beforeText = matchNode.nodeValue.slice(0, match.index);
    const matchedText = match[0];
    const afterText = matchNode.nodeValue.slice(match.index + matchedText.length);

    const parent = matchNode.parentNode;
    const span = doc.createElement('span');
    span.className = 'readeasily-pulse-highlight';
    span.textContent = matchedText;

    const frag = doc.createDocumentFragment();
    if (beforeText) frag.appendChild(doc.createTextNode(beforeText));
    frag.appendChild(span);
    if (afterText) frag.appendChild(doc.createTextNode(afterText));

    parent.replaceChild(frag, matchNode);
    span.scrollIntoView({ behavior: 'smooth', block: 'center' });

    setTimeout(() => {
      if (span.parentNode) {
        const textNode = doc.createTextNode(span.textContent);
        const p = span.parentNode;
        p.replaceChild(textNode, span);
        p.normalize();
      }
    }, 2100);

    return true;
  }

  const api = { locateAndHighlightWord };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else {
    global.ReadEasilyHighlighter = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
