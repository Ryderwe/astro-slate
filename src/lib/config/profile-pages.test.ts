import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateItemUsageStats,
  formatCurrencyAmount,
  normalizeNowConfig,
  normalizeUsesConfig,
  summarizeUsesCost,
} from './profile-pages';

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

test('normalizeUsesConfig sanitizes URLs, dates, and prices cleanly', () => {
  assert.deepEqual(normalizeUsesConfig(null), { groups: [] });
  const result = normalizeUsesConfig({
    updated: '2026-12',
    groups: [
      {
        title: 'Hardware',
        items: [
          {
            name: 'MacBook Pro',
            detail: 'Daily machine',
            link: 'https://apple.com/',
            price: 15999,
            purchasedAt: '2024-03-15',
          },
          { name: 'Unsafe Tool', link: 'javascript:alert(1)', price: -10, purchasedAt: 'invalid-date' },
          { name: '   ' },
        ],
      },
      { title: 'No Items', items: [] },
    ],
  });

  assert.equal(result.updated, '2026-12');
  assert.equal(result.groups.length, 1);
  assert.deepEqual(result.groups[0].items, [
    {
      name: 'MacBook Pro',
      detail: 'Daily machine',
      link: 'https://apple.com/',
      price: 15999,
      currency: '¥',
      purchasedAt: '2024-03-15',
    },
    { name: 'Unsafe Tool' },
  ]);
});

test('calculateItemUsageStats and summarizeUsesCost compute days used and daily amortized cost', () => {
  const ref = new Date(2026, 0, 10); // 2026-01-10 local
  const active = calculateItemUsageStats({ price: 1000, purchasedAt: '2026-01-01' }, ref);
  assert.deepEqual(active, { daysUsed: 10, dailyCost: 100 });

  const retired = calculateItemUsageStats({ price: 500, purchasedAt: '2025-01-01', retiredAt: '2025-01-05' }, ref);
  assert.deepEqual(retired, { daysUsed: 5, dailyCost: 100 });

  assert.equal(formatCurrencyAmount(15999, '¥'), '¥15,999');
  assert.equal(formatCurrencyAmount(16.063, '¥', 2), '¥16.06');

  const summary = summarizeUsesCost(
    [
      {
        title: 'Hardware',
        items: [
          { name: 'A', price: 1000, currency: '¥', purchasedAt: '2026-01-01' },
          { name: 'B', price: 500, currency: '¥', purchasedAt: '2025-01-01', retiredAt: '2025-01-05' },
          { name: 'C' },
        ],
      },
    ],
    ref,
  );
  assert.deepEqual(summary, {
    trackedCount: 2,
    totalSpent: 1500,
    totalDailyCost: 200,
    currency: '¥',
  });
});
