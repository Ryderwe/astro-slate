export type CommandGroup = 'navigation' | 'actions' | 'language';

export type CommandActionType = 'toggle-theme' | 'copy-url' | 'scroll-top';

export interface CommandItem {
  id: string;
  group: CommandGroup;
  label: string;
  hint?: string;
  keywords: string[];
  href?: string;
  action?: CommandActionType;
}

/**
 * Filter command palette items against a user query.
 * Supports an optional leading `>` prefix (VS Code / Raycast command mode).
 */
export function filterCommands(commands: readonly CommandItem[], rawQuery: string): CommandItem[] {
  const cleaned = rawQuery.trim().replace(/^>\s*/, '').toLowerCase();
  if (!cleaned) return [...commands];

  const terms = cleaned.split(/\s+/).filter(Boolean);
  return commands.filter((cmd) => {
    const haystack = [cmd.label, cmd.hint ?? '', ...cmd.keywords].join(' ').toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}

/**
 * Group commands by section in stable display order.
 */
export function groupCommands(commands: readonly CommandItem[]): Array<{ group: CommandGroup; items: CommandItem[] }> {
  const order: CommandGroup[] = ['navigation', 'actions', 'language'];
  const map = new Map<CommandGroup, CommandItem[]>();
  for (const cmd of commands) {
    const list = map.get(cmd.group) ?? [];
    list.push(cmd);
    map.set(cmd.group, list);
  }
  return order.map((group) => ({ group, items: map.get(group) ?? [] })).filter((entry) => entry.items.length > 0);
}
