export interface ShareCardPayload {
  kind: 'note' | 'post';
  title?: string;
  body: string;
  author: string;
  siteName: string;
  date: string;
  tags?: string[];
  mood?: string;
  location?: string;
  url: string;
}

export interface ShareCardMetrics {
  width: number;
  height: number;
  titleLines: string[];
  bodyLines: string[];
  tags: string[];
}

export const SHARE_CARD_WIDTH = 1080;

function charUnits(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  if (
    (code >= 0x2e80 && code <= 0x9fff) ||
    (code >= 0xac00 && code <= 0xd7af) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xff00 && code <= 0xffef)
  ) {
    return 2;
  }
  return 1;
}

function wrapSingleLine(text: string, maxUnits: number): string[] {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  if (!trimmed) return [];

  const lines: string[] = [];
  let current = '';
  let units = 0;

  for (const ch of trimmed) {
    const w = charUnits(ch);
    if (units + w > maxUnits && current.length > 0) {
      const lastSpace = current.lastIndexOf(' ');
      if (w === 1 && ch !== ' ' && lastSpace > Math.floor(current.length * 0.45)) {
        lines.push(current.slice(0, lastSpace).trimEnd());
        current = current.slice(lastSpace + 1) + ch;
        units = [...current].reduce((sum, c) => sum + charUnits(c), 0);
      } else {
        lines.push(current.trimEnd());
        current = ch === ' ' ? '' : ch;
        units = current ? w : 0;
      }
      continue;
    }
    if (current.length === 0 && ch === ' ') continue;
    current += ch;
    units += w;
  }

  if (current.trim()) lines.push(current.trim());
  return lines;
}

/**
 * Wrap multi-paragraph text into display-width-bounded lines, preserving empty paragraph spacing.
 */
export function wrapCardParagraphs(text: string, maxUnitsPerLine = 42, maxLines = 18): string[] {
  const paragraphs = text
    .replace(/\r\n/g, '\n')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (paragraphs.length === 0) return [];

  const result: string[] = [];
  for (let pIdx = 0; pIdx < paragraphs.length; pIdx += 1) {
    if (pIdx > 0 && result.length < maxLines) {
      result.push('');
    }
    const wrapped = wrapSingleLine(paragraphs[pIdx], maxUnitsPerLine);
    for (const line of wrapped) {
      if (result.length >= maxLines) {
        const lastIdx = result.length - 1;
        const last = result[lastIdx] || '';
        result[lastIdx] = last.endsWith('…') ? last : `${last.slice(0, Math.max(1, last.length - 1)).trimEnd()}…`;
        return result;
      }
      result.push(line);
    }
  }

  return result;
}

/**
 * Compute deterministic card geometry before painting onto HTML Canvas.
 */
export function computeShareCardMetrics(payload: ShareCardPayload): ShareCardMetrics {
  const titleLines = payload.title?.trim() ? wrapSingleLine(payload.title.trim(), 28).slice(0, 3) : [];
  const bodyLines = wrapCardParagraphs(payload.body, 40, payload.kind === 'note' ? 20 : 12);
  const tags = (payload.tags ?? [])
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 5);

  const outerPad = 64;
  const headerHeight = 148;
  const titleBlock = titleLines.length > 0 ? titleLines.length * 64 + 34 : 0;
  const bodyBlock = Math.max(1, bodyLines.length) * 52 + 24;
  const tagsBlock = tags.length > 0 ? 74 : 16;
  const footerHeight = 148;

  const rawHeight = outerPad * 2 + headerHeight + titleBlock + bodyBlock + tagsBlock + footerHeight;
  const height = Math.max(680, Math.min(2400, rawHeight));

  return {
    width: SHARE_CARD_WIDTH,
    height,
    titleLines,
    bodyLines,
    tags,
  };
}

/**
 * Build a clean downloadable PNG filename.
 */
export function buildShareCardFilename(kind: 'note' | 'post', label: string, date: string): string {
  const safeDate = date.replace(/[^0-9-]+/g, '').slice(0, 10) || 'card';
  const safeLabel = label
    .toLowerCase()
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return `${kind}-${safeLabel || safeDate}.png`;
}
