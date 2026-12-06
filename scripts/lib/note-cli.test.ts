import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNoteFilename, formatLocalDateTime, parseNoteCliArgs, serializeNoteMarkdown } from './note-cli';

test('parseNoteCliArgs extracts text, metadata flags, comma-separated lists, and caps images at 9', () => {
  const parsed = parseNoteCliArgs([
    '刚调通了并发队列',
    '--mood',
    '专注',
    '--location',
    '上海',
    '--tags',
    '工程,性能，工程',
    '--images',
    Array.from({ length: 12 }, (_, i) => `/img/cover/${i + 1}.webp`).join(','),
    '--link',
    'https://example.com',
    '--link-title',
    '示例文章',
    '--pinned',
  ]);
  assert.equal(parsed.text, '刚调通了并发队列');
  assert.equal(parsed.mood, '专注');
  assert.equal(parsed.location, '上海');
  assert.deepEqual(parsed.tags, ['工程', '性能']);
  assert.equal(parsed.images.length, 9);
  assert.equal(parsed.link, 'https://example.com');
  assert.equal(parsed.linkTitle, '示例文章');
  assert.equal(parsed.pinned, true);
  assert.equal(parsed.draft, false);
});

test('buildNoteFilename sanitizes optional slug and formats wall-clock timestamp', () => {
  const d = new Date(2026, 11, 6, 9, 5, 3);
  assert.equal(formatLocalDateTime(d), '2026-12-06 09:05:03');
  assert.equal(buildNoteFilename(d), '2026-12-06-090503.md');
  assert.equal(buildNoteFilename(d, 'Morning Coffee!'), '2026-12-06-090503-morning-coffee.md');
});

test('serializeNoteMarkdown outputs valid frontmatter and body', () => {
  const md = serializeNoteMarkdown(
    {
      date: '2026-12-06 09:05:03',
      mood: '专注',
      tags: ['工程'],
      images: ['/img/cover/1.webp'],
      pinned: true,
    },
    '测试随手记正文',
  );
  assert.ok(md.startsWith('---\n'));
  assert.ok(md.includes('pinned: true'));
  assert.ok(md.includes('mood: 专注'));
  assert.ok(md.endsWith('\n---\n\n测试随手记正文\n'));
});
