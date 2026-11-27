const test = require('node:test');
const assert = require('node:assert/strict');

const { isEnglishDeclaredPage, computeEnglishRatio, hasMainArticleStructure } = require('../src/content/extractor.js');

function makeMockDoc({ lang = '', metaLang = '' } = {}) {
  return {
    documentElement: { lang },
    querySelector(sel) {
      if (metaLang && sel.includes('meta')) {
        return { content: metaLang };
      }
      return null;
    }
  };
}

test('isEnglishDeclaredPage only accepts explicit English language tags', () => {
  assert.equal(isEnglishDeclaredPage(makeMockDoc({ lang: 'en' })), true);
  assert.equal(isEnglishDeclaredPage(makeMockDoc({ lang: 'en-US' })), true);
  assert.equal(isEnglishDeclaredPage(makeMockDoc({ lang: 'en_GB' })), true);
  assert.equal(isEnglishDeclaredPage(makeMockDoc({ metaLang: 'en-US' })), true);

  assert.equal(isEnglishDeclaredPage(makeMockDoc({ lang: 'zh-CN' })), false);
  assert.equal(isEnglishDeclaredPage(makeMockDoc({ lang: 'zh' })), false);
  assert.equal(isEnglishDeclaredPage(makeMockDoc({ lang: 'ja' })), false);
  assert.equal(isEnglishDeclaredPage(makeMockDoc({ lang: '' })), false);
});

test('computeEnglishRatio accurately distinguishes pure English from mixed CJK+English', () => {
  const pureEn = 'Modern distributed systems rely on idempotency and consensus protocols to mitigate split-brain failures.';
  assert.ok(computeEnglishRatio(pureEn).ratio >= 0.99);

  // Chinese forum post with many English tech words (e.g. e2ex / v2ex)
  const mixedZh = '今天在部署 Kubernetes 和 Docker 容器的时候遇到了一个很奇怪的 API 网关超时问题，排查了半天发现是 Redis 连接池耗尽导致的。';
  assert.ok(computeEnglishRatio(mixedZh).ratio < 0.25);

  // English article with a tiny bit of Chinese (<10%)
  const mostlyEn = `${'Distributed consensus algorithms ensure reliability across unreliable networks. '.repeat(5)} 附注：测试`;
  assert.ok(computeEnglishRatio(mostlyEn).ratio >= 0.9);
});

test('hasMainArticleStructure rejects homepages/feeds and accepts real articles', () => {
  const makeContainer = ({ totalText, links = [], paragraphs = [] }) => ({
    tagName: 'MAIN',
    textContent: totalText,
    querySelectorAll(sel) {
      if (sel === 'a') return links.map((t) => ({ textContent: t }));
      if (sel === 'p') return paragraphs.map((t) => ({ textContent: t }));
      return [];
    }
  });

  // 1. Homepage feed with 4 <article> cards and high link density
  const feedDoc = {
    querySelectorAll(sel) {
      return sel === 'article' ? [{}, {}, {}, {}] : [];
    }
  };
  const feedRoot = makeContainer({
    totalText: 'Breaking News Article One Read More Tech Updates Article Two Read More',
    links: ['Breaking News Article One', 'Tech Updates Article Two'],
    paragraphs: ['Short summary one.', 'Short summary two.']
  });
  assert.equal(hasMainArticleStructure(feedDoc, { pathname: '/' }, feedRoot, false), false);

  // 2. Real article page with sustained paragraphs and low link density
  const articleDoc = {
    querySelectorAll(sel) {
      return sel === 'article' ? [{}] : [];
    }
  };
  const articleRoot = makeContainer({
    totalText: 'A'.repeat(600),
    links: ['reference'],
    paragraphs: [
      'This is a long, detailed introductory paragraph explaining how distributed consensus works across unreliable networks.',
      'This second paragraph delves into the practical trade-offs of leader election, quorum reads, and replication latency.'
    ]
  });
  assert.equal(hasMainArticleStructure(articleDoc, { pathname: '/blog/consensus' }, articleRoot, false), true);
});
