import { mergeReadingItems } from '../weread/parser';
import type {
  ReadingHighlight,
  ReadingItem,
  ReadingMediaType,
  ReadingSource,
  ReadingStatus,
  ResolvedReadingConfig,
  WeReadSnapshot,
} from './types';

const VALID_TYPES = new Set<ReadingMediaType>(['book', 'movie', 'doc']);
const VALID_STATUSES = new Set<ReadingStatus>(['reading', 'done', 'wish']);
const VALID_SOURCES = new Set<ReadingSource>(['manual', 'weread']);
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

function normalizeProgress(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function normalizeHighlights(raw: unknown): ReadingHighlight[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const items: ReadingHighlight[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const text = typeof obj.text === 'string' ? obj.text.trim() : '';
    if (!text) continue;
    const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim() : undefined;
    const chapter = typeof obj.chapter === 'string' && obj.chapter.trim() ? obj.chapter.trim() : undefined;
    items.push({ text, ...(note ? { note } : {}), ...(chapter ? { chapter } : {}) });
  }
  return items.length > 0 ? items : undefined;
}

function normalizeReadingItem(entry: unknown, defaultSource: ReadingSource): ReadingItem | null {
  if (!entry || typeof entry !== 'object') return null;
  const item = entry as Record<string, unknown>;
  const title = typeof item.title === 'string' ? item.title.trim() : '';
  if (!title) return null;

  const rawType = typeof item.type === 'string' ? item.type.trim().toLowerCase() : 'book';
  const type: ReadingMediaType = VALID_TYPES.has(rawType as ReadingMediaType) ? (rawType as ReadingMediaType) : 'book';

  const rawStatus = typeof item.status === 'string' ? item.status.trim().toLowerCase() : 'done';
  const status: ReadingStatus = VALID_STATUSES.has(rawStatus as ReadingStatus) ? (rawStatus as ReadingStatus) : 'done';

  const rawSource = typeof item.source === 'string' ? item.source.trim().toLowerCase() : defaultSource;
  const source: ReadingSource = VALID_SOURCES.has(rawSource as ReadingSource) ? (rawSource as ReadingSource) : defaultSource;

  const creator = typeof item.creator === 'string' && item.creator.trim() ? item.creator.trim() : undefined;
  const date =
    typeof item.date === 'string' || typeof item.date === 'number' ? String(item.date).trim() || undefined : undefined;
  const note = typeof item.note === 'string' && item.note.trim() ? item.note.trim() : undefined;
  const link = normalizeSafeUrl(item.link);
  const cover = normalizeSafeUrl(item.cover);
  const rating = normalizeRating(item.rating);
  const progress = normalizeProgress(item.progress) ?? (status === 'done' && type === 'book' ? 100 : undefined);
  const readingTimeSeconds =
    typeof item.readingTimeSeconds === 'number' && Number.isFinite(item.readingTimeSeconds) && item.readingTimeSeconds > 0
      ? Math.round(item.readingTimeSeconds)
      : undefined;
  const bookId =
    typeof item.bookId === 'string' || typeof item.bookId === 'number' ? String(item.bookId).trim() || undefined : undefined;
  const highlights = normalizeHighlights(item.highlights);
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

  return {
    title,
    type,
    status,
    source,
    tags,
    ...(creator ? { creator } : {}),
    ...(rating !== undefined ? { rating } : {}),
    ...(date ? { date } : {}),
    ...(note ? { note } : {}),
    ...(link ? { link } : {}),
    ...(cover ? { cover } : {}),
    ...(progress !== undefined ? { progress } : {}),
    ...(readingTimeSeconds !== undefined ? { readingTimeSeconds } : {}),
    ...(bookId ? { bookId } : {}),
    ...(highlights ? { highlights } : {}),
  };
}

export function normalizeReadingConfig(raw: unknown, wereadSnapshot?: WeReadSnapshot | null): ResolvedReadingConfig {
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const intro = typeof record.intro === 'string' && record.intro.trim() ? record.intro.trim() : undefined;
  const rawItems = Array.isArray(record.items) ? record.items : [];

  const manualItems: ReadingItem[] = [];
  for (const entry of rawItems) {
    const normalized = normalizeReadingItem(entry, 'manual');
    if (normalized) manualItems.push(normalized);
  }

  const wereadBooks: ReadingItem[] = [];
  for (const entry of wereadSnapshot?.books ?? []) {
    const normalized = normalizeReadingItem(entry, 'weread');
    if (normalized) wereadBooks.push(normalized);
  }

  const items = mergeReadingItems(manualItems, wereadBooks);
  items.sort((a, b) => {
    const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    return (b.date ?? '').localeCompare(a.date ?? '');
  });

  return {
    ...(intro ? { intro } : {}),
    items,
    weread: {
      syncedAt: wereadSnapshot?.syncedAt ?? null,
      bookCount: wereadBooks.length,
      totalReadingTimeSeconds: wereadSnapshot?.totalReadingTimeSeconds ?? 0,
    },
  };
}

export interface ReadingSummary {
  byType: Record<ReadingMediaType, number>;
  byStatus: Record<ReadingStatus, number>;
  bySource: Record<ReadingSource, number>;
}

export function summarizeReadingItems(items: readonly ReadingItem[]): ReadingSummary {
  const byType: Record<ReadingMediaType, number> = { book: 0, movie: 0, doc: 0 };
  const byStatus: Record<ReadingStatus, number> = { reading: 0, done: 0, wish: 0 };
  const bySource: Record<ReadingSource, number> = { manual: 0, weread: 0 };
  for (const item of items) {
    byType[item.type] += 1;
    byStatus[item.status] += 1;
    bySource[item.source] += 1;
  }
  return { byType, byStatus, bySource };
}
