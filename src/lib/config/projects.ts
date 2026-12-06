import type { ProjectItem, ProjectStatus, ResolvedProjectsConfig } from './types';

const VALID_STATUSES = new Set<ProjectStatus>(['active', 'maintained', 'wip', 'archived']);
const DEFAULT_CATEGORY = 'Tools';

function normalizeOptionalUrl(value: unknown): string | undefined {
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

export function normalizeProjectsConfig(raw: unknown): ResolvedProjectsConfig {
  if (!raw || typeof raw !== 'object') return { items: [] };
  const record = raw as Record<string, unknown>;
  const intro = typeof record.intro === 'string' && record.intro.trim() ? record.intro.trim() : undefined;
  const rawItems = Array.isArray(record.items) ? record.items : [];

  const items: ProjectItem[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const name = typeof item.name === 'string' ? item.name.trim() : '';
    const description = typeof item.description === 'string' ? item.description.trim() : '';
    if (!name || !description) continue;

    const category = typeof item.category === 'string' && item.category.trim() ? item.category.trim() : DEFAULT_CATEGORY;
    const rawStatus = typeof item.status === 'string' ? item.status.trim().toLowerCase() : 'active';
    const status: ProjectStatus = VALID_STATUSES.has(rawStatus as ProjectStatus) ? (rawStatus as ProjectStatus) : 'active';

    const tech = Array.isArray(item.tech)
      ? [
          ...new Set(
            item.tech
              .filter((t): t is string => typeof t === 'string')
              .map((t) => t.trim())
              .filter(Boolean),
          ),
        ]
      : [];

    const repo = normalizeOptionalUrl(item.repo);
    const demo = normalizeOptionalUrl(item.demo);
    const icon = typeof item.icon === 'string' && item.icon.trim() ? item.icon.trim() : undefined;
    const year =
      typeof item.year === 'string' || typeof item.year === 'number' ? String(item.year).trim() || undefined : undefined;

    items.push({
      name,
      description,
      category,
      status,
      tech,
      featured: item.featured === true,
      ...(repo ? { repo } : {}),
      ...(demo ? { demo } : {}),
      ...(icon ? { icon } : {}),
      ...(year ? { year } : {}),
    });
  }

  // Sort featured projects first while preserving relative YAML order
  items.sort((a, b) => Number(b.featured) - Number(a.featured));

  return { ...(intro ? { intro } : {}), items };
}

export interface ProjectCategoryCount {
  category: string;
  count: number;
}

export function collectProjectCategories(items: readonly ProjectItem[]): ProjectCategoryCount[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }
  return [...counts.entries()].map(([category, count]) => ({ category, count }));
}
