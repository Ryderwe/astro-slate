import type { NowSection, ResolvedNowConfig, ResolvedUsesConfig, UsesGroup, UsesItem } from './types';

function normalizeSafeUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : undefined;
  } catch {
    return undefined;
  }
}

function normalizeOptionalString(value: unknown): string | undefined {
  if (typeof value === 'string' || typeof value === 'number') {
    const trimmed = String(value).trim();
    return trimmed || undefined;
  }
  return undefined;
}

export function normalizeNowConfig(raw: unknown): ResolvedNowConfig {
  if (!raw || typeof raw !== 'object') return { sections: [] };
  const record = raw as Record<string, unknown>;
  const updated = normalizeOptionalString(record.updated);
  const intro = normalizeOptionalString(record.intro);
  const rawSections = Array.isArray(record.sections) ? record.sections : [];

  const sections: NowSection[] = [];
  for (const entry of rawSections) {
    if (!entry || typeof entry !== 'object') continue;
    const section = entry as Record<string, unknown>;
    const title = normalizeOptionalString(section.title);
    if (!title) continue;
    const icon = normalizeOptionalString(section.icon);
    const items = Array.isArray(section.items)
      ? section.items
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
    if (items.length === 0) continue;
    sections.push({ title, ...(icon ? { icon } : {}), items });
  }

  return {
    ...(updated ? { updated } : {}),
    ...(intro ? { intro } : {}),
    sections,
  };
}

export function normalizeUsesConfig(raw: unknown): ResolvedUsesConfig {
  if (!raw || typeof raw !== 'object') return { groups: [] };
  const record = raw as Record<string, unknown>;
  const updated = normalizeOptionalString(record.updated);
  const intro = normalizeOptionalString(record.intro);
  const rawGroups = Array.isArray(record.groups) ? record.groups : [];

  const groups: UsesGroup[] = [];
  for (const entry of rawGroups) {
    if (!entry || typeof entry !== 'object') continue;
    const group = entry as Record<string, unknown>;
    const title = normalizeOptionalString(group.title);
    if (!title) continue;
    const icon = normalizeOptionalString(group.icon);
    const rawItems = Array.isArray(group.items) ? group.items : [];

    const items: UsesItem[] = [];
    for (const rawItem of rawItems) {
      if (!rawItem || typeof rawItem !== 'object') continue;
      const obj = rawItem as Record<string, unknown>;
      const name = normalizeOptionalString(obj.name);
      if (!name) continue;
      const detail = normalizeOptionalString(obj.detail);
      const link = normalizeSafeUrl(obj.link);
      items.push({
        name,
        ...(detail ? { detail } : {}),
        ...(link ? { link } : {}),
      });
    }

    if (items.length === 0) continue;
    groups.push({ title, ...(icon ? { icon } : {}), items });
  }

  return {
    ...(updated ? { updated } : {}),
    ...(intro ? { intro } : {}),
    groups,
  };
}
