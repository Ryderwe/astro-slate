import type { ReadingItem, ReadingMediaType, ReadingStatus, ResolvedReadingConfig } from './types';

const VALID_TYPES = new Set<ReadingMediaType>(['book', 'movie', 'doc']);
const VALID_STATUSES = new Set<ReadingStatus>(['reading', 'done', 'wish']);
const STATUS_ORDER: Record<ReadingStatus, number> = {
  reading: 0,
  done: 1,
  wish: 2,
};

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

function normalizeRating(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  const rounded = Math.round(value);
  if (rounded < 1) return 1;
  if (rounded > 5) return 5;
  return rounded;
}

export function normalizeReadingConfig(raw: unknown): ResolvedReadingConfig {
  if (!raw || typeof raw !== 'object') return { items: [] };
  const record = raw as Record<string, unknown>;
  const intro = typeof record.intro === 'string' && record.intro.trim() ? record.intro.trim() : undefined;
  const rawItems = Array.isArray(record.items) ? record.items : [];

  const items: ReadingItem[] = [];
  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue;
    const item = entry as Record<string, unknown>;
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (!title) continue;

    const rawType = typeof item.type === 'string' ? item.type.trim().toLowerCase() : 'book';
    const type: ReadingMediaType = VALID_TYPES.has(rawType as ReadingMediaType) ? (rawType as ReadingMediaType) : 'book';

    const rawStatus = typeof item.status === 'string' ? item.status.trim().toLowerCase() : 'done';
    const status: ReadingStatus = VALID_STATUSES.has(rawStatus as ReadingStatus) ? (rawStatus as ReadingStatus) : 'done';

    const creator = typeof item.creator === 'string' && item.creator.trim() ? item.creator.trim() : undefined;
    const date =
      typeof item.date === 'string' || typeof item.date === 'number' ? String(item.date).trim() || undefined : undefined;
    const note = typeof item.note === 'string' && item.note.trim() ? item.note.trim() : undefined;
    const link = normalizeSafeUrl(item.link);
    const rating = normalizeRating(item.rating);
    const tags = Array.isArray(item.tags)
      ? [
          ...new Set(
            item.tags
              .filter((t): t is string => typeof t === 'string')
              .map((t) => t.trim())
              .filter(Boolean),
          ),
        ]
      : [];

    items.push({
      title,
      type,
      status,
      tags,
      ...(creator ? { creator } : {}),
      ...(rating !== undefined ? { rating } : {}),
      ...(date ? { date } : {}),
      ...(note ? { note } : {}),
      ...(link ? { link } : {}),
    });
  }

  items.sort((a, b) => {
    const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    return (b.date ?? '').localeCompare(a.date ?? '');
  });

  return { ...(intro ? { intro } : {}), items };
}

export interface ReadingSummary {
  byType: Record<ReadingMediaType, number>;
  byStatus: Record<ReadingStatus, number>;
}

export function summarizeReadingItems(items: readonly ReadingItem[]): ReadingSummary {
  const byType: Record<ReadingMediaType, number> = { book: 0, movie: 0, doc: 0 };
  const byStatus: Record<ReadingStatus, number> = { reading: 0, done: 0, wish: 0 };
  for (const item of items) {
    byType[item.type] += 1;
    byStatus[item.status] += 1;
  }
  return { byType, byStatus };
}
