import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeReadingConfig, summarizeReadingItems } from './reading';

test('normalizeReadingConfig returns empty list for absent config', () => {
  assert.deepEqual(normalizeReadingConfig(undefined), {
    items: [],
    weread: { syncedAt: null, bookCount: 0, totalReadingTimeSeconds: 0 },
  });
  assert.deepEqual(normalizeReadingConfig({ items: null }), {
    items: [],
    weread: { syncedAt: null, bookCount: 0, totalReadingTimeSeconds: 0 },
  });
});

test('normalizeReadingConfig normalizes types, ratings, urls, and sorts by status then date desc', () => {
  const result = normalizeReadingConfig({
    intro: '  Books and films  ',
    items: [
      { title: 'Old Book', type: 'book', status: 'done', date: '2024-03', rating: 7 },
      { title: 'Wish Doc', type: 'doc', status: 'wish', link: 'javascript:void(0)' },
      { title: 'Current Read', type: 'book', status: 'reading', creator: 'Martin Kleppmann', tags: ['系统', '系统'] },
      { title: 'Recent Film', type: 'movie', status: 'done', date: '2026-01', rating: 4.6, link: 'https://example.com/film' },
      { title: '   ' },
    ],
  });

  assert.equal(result.intro, 'Books and films');
  assert.deepEqual(
    result.items.map((item) => item.title),
    ['Current Read', 'Recent Film', 'Old Book', 'Wish Doc'],
  );
  assert.deepEqual(result.items[0].tags, ['系统']);
  assert.equal(result.items[1].rating, 5);
  assert.equal(result.items[1].link, 'https://example.com/film');
  assert.equal(result.items[2].rating, 5);
  assert.equal(result.items[2].progress, 100);
  assert.equal(result.items[3].link, undefined);

  assert.deepEqual(summarizeReadingItems(result.items), {
    byType: { book: 2, movie: 1, doc: 1 },
    byStatus: { reading: 1, done: 2, wish: 1 },
    bySource: { manual: 4, weread: 0 },
  });
});
