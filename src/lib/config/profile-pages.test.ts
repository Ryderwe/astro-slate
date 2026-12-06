import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeNowConfig, normalizeUsesConfig } from './profile-pages';

test('normalizeNowConfig handles missing config and filters empty sections', () => {
  assert.deepEqual(normalizeNowConfig(undefined), { sections: [] });
  const result = normalizeNowConfig({
    updated: '2026-12-06',
    intro: 'What I am focused on lately.',
    sections: [
      { title: 'Building', icon: 'ri:code-line', items: ['  Blog redesign  ', ''] },
      { title: 'Empty Section', items: [] },
      { title: '   ', items: ['ignored'] },
    ],
  });
  assert.deepEqual(result, {
    updated: '2026-12-06',
    intro: 'What I am focused on lately.',
    sections: [{ title: 'Building', icon: 'ri:code-line', items: ['Blog redesign'] }],
  });
});

test('normalizeUsesConfig sanitizes URLs and preserves valid hardware/software items', () => {
  assert.deepEqual(normalizeUsesConfig(null), { groups: [] });
  const result = normalizeUsesConfig({
    updated: '2026-12',
    groups: [
      {
        title: 'Editor & Terminal',
        items: [
          { name: 'VS Code', detail: 'Daily editor', link: 'https://code.visualstudio.com/' },
          { name: 'Unsafe Tool', link: 'javascript:alert(1)' },
          { name: '   ' },
        ],
      },
      { title: 'No Items', items: [] },
    ],
  });

  assert.equal(result.updated, '2026-12');
  assert.equal(result.groups.length, 1);
  assert.deepEqual(result.groups[0].items, [
    { name: 'VS Code', detail: 'Daily editor', link: 'https://code.visualstudio.com/' },
    { name: 'Unsafe Tool' },
  ]);
});
