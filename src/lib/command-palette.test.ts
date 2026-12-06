import assert from 'node:assert/strict';
import test from 'node:test';
import { type CommandItem, filterCommands, groupCommands } from './command-palette';

const SAMPLE_COMMANDS: CommandItem[] = [
  { id: 'notes', group: 'navigation', label: '随手记', hint: '/notes', keywords: ['notes', 'moments', '随手记'] },
  { id: 'projects', group: 'navigation', label: '项目', hint: '/projects', keywords: ['projects', 'portfolio', '作品集'] },
  {
    id: 'theme',
    group: 'actions',
    label: '切换深色/浅色模式',
    keywords: ['theme', 'dark', 'light', '主题'],
    action: 'toggle-theme',
  },
  { id: 'lang-en', group: 'language', label: 'English', hint: 'EN', keywords: ['english', 'language', 'en'], href: '/en/' },
];

test('filterCommands returns all commands on empty query and supports > command prefix', () => {
  assert.equal(filterCommands(SAMPLE_COMMANDS, '').length, 4);
  assert.equal(filterCommands(SAMPLE_COMMANDS, '   ').length, 4);
  assert.equal(filterCommands(SAMPLE_COMMANDS, '>').length, 4);

  const byPrefix = filterCommands(SAMPLE_COMMANDS, '> dark');
  assert.deepEqual(
    byPrefix.map((c) => c.id),
    ['theme'],
  );
});

test('filterCommands matches CJK labels, English keywords, and multi-token queries', () => {
  assert.deepEqual(
    filterCommands(SAMPLE_COMMANDS, '作品集').map((c) => c.id),
    ['projects'],
  );
  assert.deepEqual(
    filterCommands(SAMPLE_COMMANDS, 'notes 随手记').map((c) => c.id),
    ['notes'],
  );
  assert.deepEqual(filterCommands(SAMPLE_COMMANDS, 'nonexistent'), []);
});

test('groupCommands orders sections consistently and drops empty groups', () => {
  const grouped = groupCommands(SAMPLE_COMMANDS.slice(0, 3));
  assert.deepEqual(
    grouped.map((g) => g.group),
    ['navigation', 'actions'],
  );
  assert.equal(grouped[0].items.length, 2);
  assert.equal(grouped[1].items.length, 1);
});
