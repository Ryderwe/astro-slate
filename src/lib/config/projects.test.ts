import assert from 'node:assert/strict';
import test from 'node:test';
import { collectProjectCategories, normalizeProjectsConfig } from './projects';

test('normalizeProjectsConfig returns empty list for missing or invalid config', () => {
  assert.deepEqual(normalizeProjectsConfig(undefined), { items: [] });
  assert.deepEqual(normalizeProjectsConfig(null), { items: [] });
  assert.deepEqual(normalizeProjectsConfig({ items: 'invalid' }), { items: [] });
});

test('normalizeProjectsConfig normalizes fields, deduplicates tech, filters unsafe URLs, and puts featured first', () => {
  const result = normalizeProjectsConfig({
    intro: '  Selected open-source work  ',
    items: [
      {
        name: 'CLI Tool',
        description: 'A fast CLI',
        category: 'CLI',
        status: 'maintained',
        tech: ['TypeScript', 'Node.js', 'TypeScript', ''],
        repo: 'https://github.com/example/cli',
        demo: 'javascript:alert(1)',
        year: 2025,
      },
      {
        name: 'Featured App',
        description: 'Main web app',
        status: 'unknown-status',
        featured: true,
        demo: '/notes',
      },
      {
        name: 'Missing description',
      },
    ],
  });

  assert.equal(result.intro, 'Selected open-source work');
  assert.equal(result.items.length, 2);
  assert.equal(result.items[0].name, 'Featured App');
  assert.equal(result.items[0].featured, true);
  assert.equal(result.items[0].status, 'active');
  assert.equal(result.items[0].category, 'Tools');
  assert.equal(result.items[0].demo, '/notes');

  assert.equal(result.items[1].name, 'CLI Tool');
  assert.deepEqual(result.items[1].tech, ['TypeScript', 'Node.js']);
  assert.equal(result.items[1].repo, 'https://github.com/example/cli');
  assert.equal(result.items[1].demo, undefined);
  assert.equal(result.items[1].year, '2025');
});

test('collectProjectCategories preserves encounter order with counts', () => {
  const { items } = normalizeProjectsConfig({
    items: [
      { name: 'A', description: 'a', category: 'Web' },
      { name: 'B', description: 'b', category: 'CLI' },
      { name: 'C', description: 'c', category: 'Web' },
    ],
  });
  assert.deepEqual(collectProjectCategories(items), [
    { category: 'Web', count: 2 },
    { category: 'CLI', count: 1 },
  ]);
});
