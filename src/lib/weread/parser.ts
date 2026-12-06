import type { ReadingHighlight, ReadingItem, ReadingStatus, WeReadSnapshot } from '@lib/config/types';

export interface RawWereadBook {
  bookId?: string | number;
  title?: string;
  author?: string;
  cover?: string;
  category?: string;
  categories?: Array<{ title?: string }>;
  markedStatus?: number;
  finishReading?: number;
  readUpdateTime?: number;
  newRating?: number;
  star?: number;
  intro?: string;
}

export interface RawWereadProgress {
  bookId?: string | number;
  progress?: number;
  readingTime?: number;
  updateTime?: number;
}

export interface RawWereadArchive {
  name?: string;
  bookIds?: Array<string | number>;
}

export interface RawWereadShelfPayload {
  books?: RawWereadBook[];
  bookProgress?: RawWereadProgress[];
  archive?: RawWereadArchive[];
  synckey?: number;
  errcode?: number;
  errmsg?: string;
}

export interface RawWereadBookmarkPayload {
  updated?: Array<{
    markText?: string;
    chapterName?: string;
    createTime?: number;
  }>;
  chapters?: Array<{
    chapterUid?: number;
    title?: string;
  }>;
}

export interface RawWereadReviewPayload {
  reviews?: Array<{
    review?: {
      content?: string;
      abstract?: string;
      chapterName?: string;
      createTime?: number;
    };
  }>;
}

const STATUS_ORDER: Record<ReadingStatus, number> = {
  reading: 0,
  done: 1,
  wish: 2,
};

/**
 * Clean and validate a user-provided WeRead cookie header string.
 */
export function parseWereadCookieHeader(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^cookie:\s*/i, '')
    .replace(/^['"]|['"]$/g, '')
    .replace(/[\r\n]+/g, ' ')
    .trim();
  if (!cleaned) {
    throw new Error('WEREAD_COOKIE 为空，请先从 weread.qq.com 浏览器请求头复制 Cookie。');
  }
  const hasSessionCookie = /\bwr_skey=/.test(cleaned) || /\bwr_vid=/.test(cleaned);
  if (!hasSessionCookie) {
    throw new Error('WEREAD_COOKIE 缺少 wr_skey 或 wr_vid，请确认已在 weread.qq.com 扫码登录后复制完整 Cookie。');
  }
  return cleaned;
}

/**
 * Upgrade WeRead small thumbnail URLs (`s_`) to crisp higher-resolution `t6_` HTTPS covers.
 */
export function upgradeWereadCoverUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim().replace(/^http:\/\//i, 'https://');
  if (!trimmed) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
    parsed.pathname = parsed.pathname.replace(/\/s_([^/]+)$/, '/t6_$1');
    return parsed.href;
  } catch {
    return undefined;
  }
}

/**
 * Map WeRead markedStatus / finishReading / progress values into ReadingStatus.
 * WeRead markedStatus: 4 = finished, 1 = reading, 0/other = shelf/unread.
 */
export function mapWereadStatus(markedStatus?: number, finishReading?: number, progress?: number): ReadingStatus {
  if (markedStatus === 4 || finishReading === 1 || (typeof progress === 'number' && progress >= 99)) {
    return 'done';
  }
  if (markedStatus === 1 || (typeof progress === 'number' && progress > 0)) {
    return 'reading';
  }
  return 'wish';
}

function formatEpochYearMonth(epochSeconds?: number): string | undefined {
  if (typeof epochSeconds !== 'number' || !Number.isFinite(epochSeconds) || epochSeconds <= 0) return undefined;
  const date = new Date(epochSeconds * 1000);
  if (Number.isNaN(date.getTime())) return undefined;
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function mapWereadRating(newRating?: number, star?: number): number | undefined {
  // WeRead newRating is on a 0..1000 scale (e.g. 920 -> 5 stars, 800 -> 4 stars)
  if (typeof newRating === 'number' && Number.isFinite(newRating) && newRating > 0) {
    return Math.max(1, Math.min(5, Math.round(newRating / 200)));
  }
  if (typeof star === 'number' && Number.isFinite(star) && star > 0) {
    return Math.max(1, Math.min(5, Math.round(star / 20)));
  }
  return undefined;
}

/**
 * Extract up to `maxCount` clean highlights & thoughts from WeRead bookmark/review payloads.
 */
export function parseWereadHighlightsPayload(
  bookmarks?: RawWereadBookmarkPayload,
  reviews?: RawWereadReviewPayload,
  maxCount = 8,
): ReadingHighlight[] {
  const results: Array<ReadingHighlight & { ts: number }> = [];
  const seenText = new Set<string>();

  for (const item of reviews?.reviews ?? []) {
    const rev = item.review;
    const text = rev?.abstract?.trim() || rev?.content?.trim() || '';
    if (!text) continue;
    const note = rev?.abstract?.trim() && rev?.content?.trim() ? rev.content.trim() : undefined;
    const key = text.slice(0, 60);
    if (seenText.has(key)) continue;
    seenText.add(key);
    results.push({
      text: text.length > 240 ? `${text.slice(0, 239)}…` : text,
      ...(note ? { note: note.length > 200 ? `${note.slice(0, 199)}…` : note } : {}),
      ...(rev?.chapterName?.trim() ? { chapter: rev.chapterName.trim() } : {}),
      ts: rev?.createTime ?? 0,
    });
  }

  for (const item of bookmarks?.updated ?? []) {
    const text = item.markText?.trim() ?? '';
    if (!text) continue;
    const key = text.slice(0, 60);
    if (seenText.has(key)) continue;
    seenText.add(key);
    results.push({
      text: text.length > 240 ? `${text.slice(0, 239)}…` : text,
      ...(item.chapterName?.trim() ? { chapter: item.chapterName.trim() } : {}),
      ts: item.createTime ?? 0,
    });
  }

  return results
    .sort((a, b) => b.ts - a.ts)
    .slice(0, maxCount)
    .map(({ ts: _ts, ...highlight }) => highlight);
}

/**
 * Normalize a raw WeRead `/web/shelf/sync` JSON payload into our static `WeReadSnapshot`.
 */
export function normalizeWereadShelfPayload(
  payload: RawWereadShelfPayload,
  options: {
    syncedAt?: string;
    coverByBookId?: ReadonlyMap<string, string>;
    highlightsByBookId?: ReadonlyMap<string, ReadingHighlight[]>;
  } = {},
): WeReadSnapshot {
  const progressByBookId = new Map<string, RawWereadProgress>();
  for (const prog of payload.bookProgress ?? []) {
    if (prog.bookId !== undefined && prog.bookId !== null) {
      progressByBookId.set(String(prog.bookId), prog);
    }
  }

  const foldersByBookId = new Map<string, string[]>();
  for (const folder of payload.archive ?? []) {
    const name = folder.name?.trim();
    if (!name) continue;
    for (const id of folder.bookIds ?? []) {
      const key = String(id);
      const list = foldersByBookId.get(key) ?? [];
      if (!list.includes(name)) list.push(name);
      foldersByBookId.set(key, list);
    }
  }

  const books: ReadingItem[] = [];
  let totalReadingTimeSeconds = 0;

  for (const raw of payload.books ?? []) {
    const title = raw.title?.trim() ?? '';
    const bookId = raw.bookId !== undefined && raw.bookId !== null ? String(raw.bookId).trim() : '';
    if (!title || !bookId) continue;

    const prog = progressByBookId.get(bookId);
    const rawProgress = typeof prog?.progress === 'number' && Number.isFinite(prog.progress) ? prog.progress : undefined;
    const status = mapWereadStatus(raw.markedStatus, raw.finishReading, rawProgress);
    const progress =
      status === 'done' ? 100 : rawProgress !== undefined ? Math.max(0, Math.min(100, Math.round(rawProgress))) : undefined;
    const readingTimeSeconds =
      typeof prog?.readingTime === 'number' && Number.isFinite(prog.readingTime) && prog.readingTime > 0
        ? Math.round(prog.readingTime)
        : undefined;

    if (readingTimeSeconds) totalReadingTimeSeconds += readingTimeSeconds;

    const localCover = options.coverByBookId?.get(bookId);
    const cover = localCover || upgradeWereadCoverUrl(raw.cover);
    const highlights = options.highlightsByBookId?.get(bookId);
    const rating = mapWereadRating(raw.newRating, raw.star);
    const date = formatEpochYearMonth(prog?.updateTime || raw.readUpdateTime);

    const categoryTags = [
      ...(foldersByBookId.get(bookId) ?? []),
      ...(raw.category?.trim() ? [raw.category.trim()] : []),
      ...(raw.categories?.map((c) => c.title?.trim() ?? '').filter(Boolean) ?? []),
    ];
    const tags = [...new Set(categoryTags)].slice(0, 4);

    books.push({
      title,
      type: 'book',
      status,
      source: 'weread',
      bookId,
      tags,
      ...(raw.author?.trim() ? { creator: raw.author.trim() } : {}),
      ...(cover ? { cover } : {}),
      ...(progress !== undefined ? { progress } : {}),
      ...(readingTimeSeconds !== undefined ? { readingTimeSeconds } : {}),
      ...(rating !== undefined ? { rating } : {}),
      ...(date ? { date } : {}),
      ...(highlights && highlights.length > 0 ? { highlights } : {}),
    });
  }

  books.sort((a, b) => {
    const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    const dateDiff = (b.date ?? '').localeCompare(a.date ?? '');
    if (dateDiff !== 0) return dateDiff;
    return (b.readingTimeSeconds ?? 0) - (a.readingTimeSeconds ?? 0);
  });

  return {
    syncedAt: options.syncedAt ?? new Date().toISOString().slice(0, 10),
    totalReadingTimeSeconds,
    books,
  };
}

function normalizeTitleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]+/gu, '')
    .trim();
}

/**
 * Merge manual `config/site.yaml` reading items with synced WeRead books.
 * When a book appears in both, preserve manual notes/rating/tags while enriching cover/progress/highlights from WeRead.
 */
export function mergeReadingItems(manualItems: readonly ReadingItem[], wereadBooks: readonly ReadingItem[]): ReadingItem[] {
  if (wereadBooks.length === 0) return [...manualItems];

  const merged: ReadingItem[] = [];
  const wereadByTitle = new Map<string, ReadingItem>();
  for (const book of wereadBooks) {
    wereadByTitle.set(normalizeTitleKey(book.title), book);
  }

  const consumedKeys = new Set<string>();
  for (const manual of manualItems) {
    const key = normalizeTitleKey(manual.title);
    const match = manual.type === 'book' ? wereadByTitle.get(key) : undefined;
    if (match) {
      consumedKeys.add(key);
      merged.push({
        ...match,
        ...manual,
        source: 'weread',
        cover: manual.cover ?? match.cover,
        progress: manual.progress ?? match.progress,
        readingTimeSeconds: manual.readingTimeSeconds ?? match.readingTimeSeconds,
        bookId: manual.bookId ?? match.bookId,
        highlights: manual.highlights?.length ? manual.highlights : match.highlights,
        tags: [...new Set([...manual.tags, ...match.tags])].slice(0, 5),
      });
    } else {
      merged.push(manual);
    }
  }

  for (const book of wereadBooks) {
    const key = normalizeTitleKey(book.title);
    if (!consumedKeys.has(key)) merged.push(book);
  }

  merged.sort((a, b) => {
    const statusDiff = STATUS_ORDER[a.status] - STATUS_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    return (b.date ?? '').localeCompare(a.date ?? '');
  });

  return merged;
}

/**
 * Format cumulative reading duration in seconds into a concise localized string.
 */
export function formatReadingDuration(seconds: number | undefined, locale = 'zh'): string {
  if (!seconds || !Number.isFinite(seconds) || seconds < 60) return '';
  const totalMinutes = Math.round(seconds / 60);
  if (totalMinutes < 60) {
    if (locale === 'zh') return `${totalMinutes} 分钟`;
    if (locale === 'ja') return `${totalMinutes} 分`;
    if (locale === 'ko') return `${totalMinutes}분`;
    return `${totalMinutes}m`;
  }
  const hours = Math.round((totalMinutes / 60) * 10) / 10;
  if (locale === 'zh') return `${hours} 小时`;
  if (locale === 'ja') return `${hours} 時間`;
  if (locale === 'ko') return `${hours}시간`;
  return `${hours}h`;
}
