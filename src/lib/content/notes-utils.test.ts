import assert from 'node:assert/strict';
import test from 'node:test';
import {
  collectNoteTags,
  extractNoteExcerpt,
  formatNoteAnchorId,
  getNoteImageGridLayout,
  normalizeNoteImages,
  sortNotes,
} from './notes-utils';

test('normalizeNoteImages supports strings and objects and caps at 9 images', () => {
  const input = [
    '/img/cover/1.webp',
    { src: '  /img/cover/2.webp  ', alt: '  Architecture  ' },
    '',
    { src: '   ' },
    ...Array.from({ length: 10 }, (_, i) => `/img/cover/${i + 3}.webp`),
  ];
  const result = normalizeNoteImages(input);
  assert.equal(result.length, 9);
  assert.deepEqual(result[0], { src: '/img/cover/1.webp', alt: '' });
  assert.deepEqual(result[1], { src: '/img/cover/2.webp', alt: 'Architecture' });
});

test('getNoteImageGridLayout follows WeChat Moments grid rules', () => {
  assert.equal(getNoteImageGridLayout(0), 'none');
  assert.equal(getNoteImageGridLayout(1), 'single');
  assert.equal(getNoteImageGridLayout(2), 'grid-2');
  assert.equal(getNoteImageGridLayout(3), 'grid-3');
  assert.equal(getNoteImageGridLayout(4), 'grid-2');
  assert.equal(getNoteImageGridLayout(5), 'grid-3');
  assert.equal(getNoteImageGridLayout(9), 'grid-3');
});

test('sortNotes places pinned notes first then sorts by date descending without mutating input', () => {
  const items = [
    { id: 'old', data: { date: new Date('2025-01-01T00:00:00Z') } },
    { id: 'pinned-old', data: { date: new Date('2024-06-01T00:00:00Z'), pinned: true } },
    { id: 'newest', data: { date: new Date('2026-01-01T00:00:00Z') } },
    { id: 'pinned-new', data: { date: new Date('2025-12-01T00:00:00Z'), pinned: true } },
  ];
  const sorted = sortNotes(items);
  assert.deepEqual(
    sorted.map((item) => item.id),
    ['pinned-new', 'pinned-old', 'newest', 'old'],
  );
  assert.equal(items[0].id, 'old');
});

test('collectNoteTags deduplicates within a note and sorts by descending count', () => {
  const tags = collectNoteTags([
    { data: { tags: ['日常', '日常', '工程'] } },
    { data: { tags: ['工程', '摄影'] } },
    { data: { tags: ['工程'] } },
  ]);
  assert.deepEqual(tags, [
    { tag: '工程', count: 3 },
    { tag: '日常', count: 1 },
    { tag: '摄影', count: 1 },
  ]);
});

test('extractNoteExcerpt strips Markdown formatting and truncates cleanly', () => {
  const body = `> **今日思考**\n\n用 \`Astro\` 重构了[个人博客](https://example.com)，感觉很清爽。\n\n- 极简\n- 高效`;
  assert.equal(extractNoteExcerpt(body, 100), '今日思考 用 Astro 重构了个人博客，感觉很清爽。 极简 高效');
  assert.equal(extractNoteExcerpt('这是一段超过长度限制的文字测试', 8), '这是一段超过长…');
});

test('formatNoteAnchorId produces a safe anchor id', () => {
  assert.equal(formatNoteAnchorId('2026/01-hello-world.md'), 'note-2026-01-hello-world');
  assert.equal(formatNoteAnchorId('///'), 'note-item');
});
