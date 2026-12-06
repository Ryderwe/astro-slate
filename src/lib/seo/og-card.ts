export interface OgCardOptions {
  title: string;
  subtitle?: string;
  category?: string;
  date?: string;
  siteName: string;
  siteHost?: string;
  tags?: string[];
}

export const OG_CARD_WIDTH = 1200;
export const OG_CARD_HEIGHT = 630;

export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function charDisplayWidth(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  // CJK Unified Ideographs, Hiragana, Katakana, Hangul, Fullwidth punctuation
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

/**
 * Wrap mixed CJK + Latin title text into balanced lines using character display-width units.
 */
export function wrapOgTitle(title: string, maxUnits = 30, maxLines = 3): string[] {
  const normalized = title.replace(/\s+/g, ' ').trim();
  if (!normalized) return [''];

  const lines: string[] = [];
  let current = '';
  let currentUnits = 0;
  const chars = [...normalized];

  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const w = charDisplayWidth(ch);

    if (currentUnits + w > maxUnits && current.length > 0) {
      // Avoid breaking inside an ASCII word when a nearby space exists
      const lastSpace = current.lastIndexOf(' ');
      if (w === 1 && ch !== ' ' && lastSpace > Math.floor(current.length * 0.45)) {
        lines.push(current.slice(0, lastSpace).trimEnd());
        const carry = current.slice(lastSpace + 1);
        current = carry + ch;
        currentUnits = [...current].reduce((sum, c) => sum + charDisplayWidth(c), 0);
      } else {
        lines.push(current.trimEnd());
        current = ch === ' ' ? '' : ch;
        currentUnits = current ? w : 0;
      }

      if (lines.length === maxLines) {
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.endsWith('…') ? last : `${last.slice(0, Math.max(1, last.length - 1)).trimEnd()}…`;
        return lines;
      }
      continue;
    }

    if (current.length === 0 && ch === ' ') continue;
    current += ch;
    currentUnits += w;
  }

  if (current.trim()) lines.push(current.trim());
  return lines.slice(0, maxLines);
}

/**
 * Canonical public path for a post's build-time generated OG PNG card.
 */
export function getPostOgImagePath(slug: string): string {
  const encoded = slug
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `/og/${encoded}.png`;
}

/**
 * Render a 1200x630 minimalist dark-slate & cobalt geometric SVG social preview card.
 */
export function buildOgCardSvg(options: OgCardOptions): string {
  const titleLines = wrapOgTitle(options.title, 28, 3);
  const titleFontSize = titleLines.length >= 3 ? 52 : 60;
  const titleLineHeight = Math.round(titleFontSize * 1.32);
  const titleStartY = titleLines.length === 1 ? 290 : titleLines.length === 2 ? 255 : 228;

  const subtitle = options.subtitle?.trim() ? wrapOgTitle(options.subtitle.trim(), 56, 1)[0] : '';
  const category = options.category?.trim() ?? '';
  const date = options.date?.trim() ?? '';
  const siteName = options.siteName.trim() || 'TechLog';
  const siteHost = options.siteHost?.trim() ?? '';
  const tags = (options.tags ?? [])
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 3);

  const fontStack =
    "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Microsoft YaHei', 'Segoe UI', sans-serif";

  const titleSpans = titleLines
    .map(
      (line, index) =>
        `<text x="84" y="${titleStartY + index * titleLineHeight}" fill="#f8fafc" font-family="${fontStack}" font-size="${titleFontSize}" font-weight="700" letter-spacing="-0.02em">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const subtitleY = titleStartY + titleLines.length * titleLineHeight + 18;
  const subtitleSvg = subtitle
    ? `<text x="84" y="${subtitleY}" fill="#94a3b8" font-family="${fontStack}" font-size="25" font-weight="400">${escapeXml(subtitle)}</text>`
    : '';

  const categoryBadgeWidth = Math.max(108, [...category].reduce((sum, c) => sum + charDisplayWidth(c), 0) * 13 + 44);
  const categorySvg = category
    ? `<g>
    <rect x="84" y="78" width="${categoryBadgeWidth}" height="42" rx="21" fill="rgba(37, 99, 235, 0.22)" stroke="rgba(96, 165, 250, 0.45)" stroke-width="1.5" />
    <circle cx="106" cy="99" r="5" fill="#60a5fa" />
    <text x="122" y="106" fill="#dbeafe" font-family="${fontStack}" font-size="20" font-weight="600">${escapeXml(category)}</text>
  </g>`
    : '';

  const metaItems = [date, ...tags.map((tag) => `#${tag}`)].filter(Boolean).join('   ·   ');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_CARD_WIDTH}" height="${OG_CARD_HEIGHT}" viewBox="0 0 ${OG_CARD_WIDTH} ${OG_CARD_HEIGHT}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b1120" />
      <stop offset="55%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#172554" />
    </linearGradient>
    <linearGradient id="accentBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#3b82f6" />
      <stop offset="100%" stop-color="#6366f1" />
    </linearGradient>
    <radialGradient id="glow" cx="85%" cy="18%" r="52%">
      <stop offset="0%" stop-color="#2563eb" stop-opacity="0.32" />
      <stop offset="100%" stop-color="#0f172a" stop-opacity="0" />
    </radialGradient>
    <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse">
      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(148, 163, 184, 0.08)" stroke-width="1" />
    </pattern>
  </defs>

  <rect width="${OG_CARD_WIDTH}" height="${OG_CARD_HEIGHT}" fill="url(#bg)" />
  <rect width="${OG_CARD_WIDTH}" height="${OG_CARD_HEIGHT}" fill="url(#grid)" />
  <rect width="${OG_CARD_WIDTH}" height="${OG_CARD_HEIGHT}" fill="url(#glow)" />
  <rect x="0" y="0" width="${OG_CARD_WIDTH}" height="8" fill="url(#accentBar)" />

  <g opacity="0.22" stroke="#60a5fa" stroke-width="1.5" fill="none">
    <rect x="960" y="64" width="168" height="168" rx="20" />
    <rect x="996" y="100" width="96" height="96" rx="12" />
    <circle cx="1044" cy="148" r="22" />
  </g>

  ${categorySvg}
  ${titleSpans}
  ${subtitleSvg}

  <line x1="84" y1="510" x2="1116" y2="510" stroke="rgba(148, 163, 184, 0.22)" stroke-width="1.5" />

  <rect x="84" y="538" width="10" height="36" rx="5" fill="url(#accentBar)" />
  <text x="108" y="564" fill="#e2e8f0" font-family="${fontStack}" font-size="26" font-weight="700">${escapeXml(siteName)}</text>
  ${siteHost ? `<text x="1116" y="564" text-anchor="end" fill="#64748b" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="22">${escapeXml(siteHost)}</text>` : ''}
  ${metaItems ? `<text x="84" y="486" fill="#94a3b8" font-family="${fontStack}" font-size="22" font-weight="500">${escapeXml(metaItems)}</text>` : ''}
</svg>`;
}
