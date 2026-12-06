import assert from 'node:assert/strict';
import test from 'node:test';
import type { ReadingItem } from '@lib/config/types';
import {
  formatReadingDuration,
  mapWereadStatus,
  mergeReadingItems,
  normalizeWereadShelfPayload,
  parseWereadCookieHeader,
  parseWereadHighlightsPayload,
  upgradeWereadCoverUrl,
} from './parser';

test('parseWereadCookieHeader normalizes prefix/quotes and rejects missing session keys', () => {
  assert.equal(parseWereadCookieHeader('  Cookie: "wr_vid=12345; wr_skey=abcde"  '), 'wr_vid=12345; wr_skey=abcde');
  assert.throws(() => parseWereadCookieHeader('   '), /WEREAD_COOKIE 为空/);
  assert.throws(() => parseWereadCookieHeader('foo=bar; baz=qux'), /缺少 wr_skey 或 wr_vid/);
});

test('upgradeWereadCoverUrl converts http small thumbnails to https t6 covers', () => {
  assert.equal(
    upgradeWereadCoverUrl('http://wfqqreader-1252317822.image.myqcloud.com/cover/123/s_12345.jpg'),
    'https://wfqqreader-1252317822.image.myqcloud.com/cover/123/t6_12345.jpg',
  );
  assert.equal(upgradeWereadCoverUrl('javascript:alert(1)'), undefined);
});

test('mapWereadStatus maps markedStatus, finishReading, and progress consistently', () => {
  assert.equal(mapWereadStatus(4, 0, 12), 'done');
  assert.equal(mapWereadStatus(1, 1, 80), 'done');
  assert.equal(mapWereadStatus(0, 0, 99), 'done');
  assert.equal(mapWereadStatus(1, 0, 42), 'reading');
  assert.equal(mapWereadStatus(0, 0, 10), 'reading');
  assert.equal(mapWereadStatus(0, 0, 0), 'wish');
});

test('parseWereadHighlightsPayload deduplicates and prioritizes newest reviews & bookmarks', () => {
  const highlights = parseWereadHighlightsPayload(
    {
      updated: [
        { markText: '深度模块隐藏了内部复杂度', chapterName: '第 4 章', createTime: 100 },
        { markText: '同一句划线不重复', chapterName: '第 1 章', createTime: 50 },
      ],
    },
    {
      reviews: [
        {
          review: {
            abstract: '同一句划线不重复',
            content: '这条是我的想法笔记',
            chapterName: '第 1 章',
            createTime: 200,
          },
        },
      ],
    },
  );

  assert.equal(highlights.length, 2);
  assert.deepEqual(highlights[0], {
    text: '同一句划线不重复',
    note: '这条是我的想法笔记',
    chapter: '第 1 章',
  });
  assert.deepEqual(highlights[1], {
    text: '深度模块隐藏了内部复杂度',
    chapter: '第 4 章',
  });
});

test('normalizeWereadShelfPayload builds snapshot with folders, covers, progress, and reading time', () => {
  const snapshot = normalizeWereadShelfPayload(
    {
      books: [
        {
          bookId: '33001',
          title: '数据密集型应用系统设计',
          author: 'Martin Kleppmann',
          cover: 'http://example.com/s_33001.jpg',
          category: '计算机',
          markedStatus: 1,
          newRating: 960,
        },
        {
          bookId: '33002',
          title: '置身事内',
          author: '兰小欢',
          markedStatus: 4,
          readUpdateTime: 1735689600,
        },
      ],
      bookProgress: [
        { bookId: '33001', progress: 64, readingTime: 7200, updateTime: 1767225600 },
        { bookId: '33002', progress: 100, readingTime: 18000, updateTime: 1735689600 },
      ],
      archive: [{ name: '技术必读', bookIds: ['33001'] }],
    },
    {
      syncedAt: '2026-12-06',
      coverByBookId: new Map([['33001', '/img/books/33001.webp']]),
    },
  );

  assert.equal(snapshot.syncedAt, '2026-12-06');
  assert.equal(snapshot.totalReadingTimeSeconds, 25200);
  assert.equal(snapshot.books.length, 2);
  assert.equal(snapshot.books[0].title, '数据密集型应用系统设计');
  assert.equal(snapshot.books[0].status, 'reading');
  assert.equal(snapshot.books[0].progress, 64);
  assert.equal(snapshot.books[0].cover, '/img/books/33001.webp');
  assert.deepEqual(snapshot.books[0].tags, ['技术必读', '计算机']);
  assert.equal(snapshot.books[0].rating, 5);
  assert.equal(snapshot.books[1].status, 'done');
  assert.equal(snapshot.books[1].progress, 100);
});

test('mergeReadingItems deduplicates overlapping titles while preserving manual notes', () => {
  const manual: ReadingItem[] = [
    {
      title: '思考，快与慢',
      creator: 'Daniel Kahneman',
      type: 'book',
      status: 'done',
      source: 'manual',
      note: '手写书评',
      rating: 4,
      tags: ['心理学'],
    },
    {
      title: '奥本海默',
      type: 'movie',
      status: 'done',
      source: 'manual',
      tags: ['传记'],
    },
  ];
  const weread: ReadingItem[] = [
    {
      title: '思考快与慢',
      type: 'book',
      status: 'done',
      source: 'weread',
      bookId: '999',
      cover: '/img/books/999.webp',
      progress: 100,
      readingTimeSeconds: 36000,
      tags: ['经管'],
    },
    {
      title: '新同步的书',
      type: 'book',
      status: 'reading',
      source: 'weread',
      bookId: '1000',
      progress: 35,
      tags: ['工程'],
    },
  ];

  const merged = mergeReadingItems(manual, weread);
  assert.equal(merged.length, 3);
  assert.equal(merged[0].title, '新同步的书');
  const kahneman = merged.find((b) => b.bookId === '999');
  assert.ok(kahneman);
  assert.equal(kahneman.note, '手写书评');
  assert.equal(kahneman.cover, '/img/books/999.webp');
  assert.equal(kahneman.readingTimeSeconds, 36000);
  assert.deepEqual(kahneman.tags, ['心理学', '经管']);
});

test('formatReadingDuration formats minutes and hours cleanly across locales', () => {
  assert.equal(formatReadingDuration(30, 'zh'), '');
  assert.equal(formatReadingDuration(1800, 'zh'), '30 分钟');
  assert.equal(formatReadingDuration(5400, 'zh'), '1.5 小时');
  assert.equal(formatReadingDuration(5400, 'en'), '1.5h');
});
