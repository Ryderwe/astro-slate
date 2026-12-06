import assert from 'node:assert/strict';
import test from 'node:test';
import { buildShareCardFilename, computeShareCardMetrics, SHARE_CARD_WIDTH, wrapCardParagraphs } from './share-card-layout';

test('wrapCardParagraphs preserves paragraph breaks and truncates gracefully at maxLines', () => {
  const lines = wrapCardParagraphs('第一段内容。\n\n第二段内容继续展开。', 30, 10);
  assert.deepEqual(lines, ['第一段内容。', '', '第二段内容继续展开。']);

  const truncated = wrapCardParagraphs('这是一个很长的段落用于测试最大行数限制时的自动省略号截断逻辑', 10, 2);
  assert.equal(truncated.length, 2);
  assert.ok(truncated[1].endsWith('…'));
});

test('computeShareCardMetrics calculates dynamic height within safe bounds', () => {
  const metrics = computeShareCardMetrics({
    kind: 'post',
    title: 'Astro 现代博客架构演进',
    body: '从零开始打造一个极简、高性能、无二次元元素的现代技术博客。',
    author: 'Author',
    siteName: 'TechLog',
    date: '2026-12-06',
    tags: ['Astro', '架构'],
    url: 'https://example.com/post/astro',
  });

  assert.equal(metrics.width, SHARE_CARD_WIDTH);
  assert.ok(metrics.height >= 680 && metrics.height <= 2400);
  assert.equal(metrics.titleLines.length, 1);
  assert.ok(metrics.bodyLines.length >= 1);
  assert.deepEqual(metrics.tags, ['Astro', '架构']);
});

test('buildShareCardFilename produces safe png filenames', () => {
  assert.equal(buildShareCardFilename('post', 'Astro Guide: 2026!', '2026-12-06'), 'post-astro-guide-2026.png');
  assert.equal(buildShareCardFilename('note', '   ', '2026-12-06 21:00'), 'note-2026-12-06.png');
});
