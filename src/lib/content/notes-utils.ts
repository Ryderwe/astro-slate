import type { NoteGridLayout, NoteImage, NoteImageInput, NoteLink, NoteLinkInput, NoteTagCount } from '@/types/note';

export const MAX_NOTE_IMAGES = 9;
export const DEFAULT_NOTES_PAGE_SIZE = 10;

/**
 * Normalize an optional link share card entry into a validated HTTP(S) link object.
 */
export function normalizeNoteLink(link?: NoteLinkInput): NoteLink | null {
  if (!link) return null;
  const rawUrl = typeof link === 'string' ? link.trim() : (link.url?.trim() ?? '');
  if (!rawUrl) return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;

  const fallbackSite = parsed.hostname.replace(/^www\./i, '');
  if (typeof link === 'string') {
    const pathPart = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname.replace(/\/$/, '') : '';
    return {
      url: parsed.href,
      title: pathPart ? `${fallbackSite}${pathPart}` : fallbackSite,
      site: fallbackSite,
    };
  }

  const site = link.site?.trim() || fallbackSite;
  const title = link.title?.trim() || fallbackSite;
  const description = link.description?.trim() || undefined;

  return {
    url: parsed.href,
    title,
    ...(description ? { description } : {}),
    site,
  };
}

/**
 * Check whether a note matches the active tag and space-separated search query terms.
 */
export function matchesNoteFilters(
  note: { tags: readonly string[]; searchText: string },
  selectedTag: string,
  query: string,
): boolean {
  if (selectedTag && !note.tags.includes(selectedTag)) return false;
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = note.searchText.toLowerCase();
  return terms.every((term) => haystack.includes(term));
}

/**
 * Normalize raw frontmatter image entries into `{ src, alt }` items, capped at 9 (WeChat Moments grid limit).
 */
export function normalizeNoteImages(images?: NoteImageInput[]): NoteImage[] {
  if (!images?.length) return [];
  const normalized: NoteImage[] = [];
  for (const item of images) {
    if (normalized.length >= MAX_NOTE_IMAGES) break;
    if (typeof item === 'string') {
      const src = item.trim();
      if (src) normalized.push({ src, alt: '' });
    } else if (item && typeof item.src === 'string') {
      const src = item.src.trim();
      if (src) normalized.push({ src, alt: item.alt?.trim() ?? '' });
    }
  }
  return normalized;
}

/**
 * Resolve WeChat Moments-style adaptive media grid layout:
 * - 0: none
 * - 1: single natural-aspect photo
 * - 2 or 4: 2-column grid (2x1 or 2x2)
 * - 3 or 5..9: 3-column square grid
 */
export function getNoteImageGridLayout(count: number): NoteGridLayout {
  if (count <= 0) return 'none';
  if (count === 1) return 'single';
  if (count === 2 || count === 4) return 'grid-2';
  return 'grid-3';
}

/**
 * Sort notes immutably: pinned items first, then newest date descending.
 */
export function sortNotes<T extends { data: { date: Date; pinned?: boolean } }>(notes: readonly T[]): T[] {
  return [...notes].sort((a, b) => {
    const pinnedDiff = Number(Boolean(b.data.pinned)) - Number(Boolean(a.data.pinned));
    if (pinnedDiff !== 0) return pinnedDiff;
    return b.data.date.getTime() - a.data.date.getTime();
  });
}

/**
 * Aggregate tag frequencies across notes (deduplicated per note), ordered by count descending then tag name.
 */
export function collectNoteTags<T extends { data: { tags?: string[] } }>(notes: readonly T[]): NoteTagCount[] {
  const counts = new Map<string, number>();
  for (const note of notes) {
    const seen = new Set<string>();
    for (const raw of note.data.tags ?? []) {
      const tag = raw.trim();
      if (!tag || seen.has(tag)) continue;
      seen.add(tag);
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'zh-CN'));
}

/**
 * Strip basic Markdown syntax into a clean single-line excerpt for the homepage ticker and RSS titles.
 */
export function extractNoteExcerpt(body: string | undefined, maxLength = 120): string {
  if (!body) return '';
  const plain = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/[*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

/**
 * Build a stable, URL-safe DOM anchor ID from a content collection entry id.
 */
export function formatNoteAnchorId(entryId: string): string {
  const cleaned = entryId
    .replace(/\.(md|mdx)$/i, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `note-${cleaned || 'item'}`;
}
