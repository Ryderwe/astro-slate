/**
 * Pure utilities for extracting the first renderable image from Markdown content
 * and resolving a post's effective card cover.
 */

export interface CoverResolvablePost {
  body?: string;
  data?: {
    cover?: string;
    password?: string;
  };
}

/**
 * Strip non-renderable or protected regions (fenced code blocks, encrypted blocks,
 * HTML comments, and inline code spans) before scanning for images.
 */
function stripIgnoredMarkdownRegions(markdown: string): string {
  return (
    markdown
      // Encrypted directive blocks: :::encrypted ... :::
      .replace(/^ {0,3}(:{3,})encrypted\b[^\n]*\n[\s\S]*?^ {0,3}\1\s*$/gim, '')
      // Fenced code blocks: ```...``` or ~~~...~~~
      .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[ \t]*$/gm, '')
      // HTML comments
      .replace(/<!--[\s\S]*?-->/g, '')
      // Inline code spans (single or multiple backticks)
      .replace(/(`+)([\s\S]*?)\1/g, '')
  );
}

/**
 * Normalize and validate a candidate image URL extracted from Markdown or HTML.
 */
function normalizeImageUrl(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  let candidate = raw.trim();
  if (!candidate) return undefined;

  if (candidate.startsWith('<') && candidate.endsWith('>')) {
    candidate = candidate.slice(1, -1).trim();
  }

  // Strip optional Markdown title when not enclosed in angle brackets
  if (!raw.trim().startsWith('<')) {
    const spaceIdx = candidate.search(/\s/);
    if (spaceIdx > 0) {
      candidate = candidate.slice(0, spaceIdx);
    }
  }

  if (!candidate) return undefined;
  if (/^(javascript|data|vbscript):/i.test(candidate) || candidate.startsWith('#')) {
    return undefined;
  }

  return candidate;
}

/**
 * Parse Markdown link reference definitions (`[id]: url`) from cleaned content.
 */
function parseReferenceDefinitions(cleaned: string): Map<string, string> {
  const defs = new Map<string, string>();
  const defPattern = /^ {0,3}\[([^\]]+)\]:[ \t]*(?:<([^>\n]+)>|(\S+))/gm;
  let match: RegExpExecArray | null = defPattern.exec(cleaned);
  while (match !== null) {
    const label = match[1].trim().toLowerCase();
    const url = normalizeImageUrl(match[2] ?? match[3]);
    if (label && url && !defs.has(label)) {
      defs.set(label, url);
    }
    match = defPattern.exec(cleaned);
  }
  return defs;
}

/**
 * Extract the URL of the first renderable image in Markdown/HTML body text.
 * Supports inline Markdown images, reference-style images, and HTML `<img>` tags,
 * while ignoring code blocks, inline code, HTML comments, and `:::encrypted` blocks.
 */
export function extractFirstImageFromMarkdown(markdown: string | undefined): string | undefined {
  if (!markdown) return undefined;

  const cleaned = stripIgnoredMarkdownRegions(markdown);
  const referenceDefs = parseReferenceDefinitions(cleaned);

  const candidates: Array<{ index: number; url: string }> = [];

  // 1. Inline Markdown images: ![alt](<url> "title") or ![alt](url "title")
  const inlineImagePattern =
    /!\[[^\]]*\]\(\s*(?:<([^>\n]+)>|((?:[^()\s]+|\([^()\s]*\))+))(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g;
  let match: RegExpExecArray | null = inlineImagePattern.exec(cleaned);
  while (match !== null) {
    const url = normalizeImageUrl(match[1] ?? match[2]);
    if (url) {
      candidates.push({ index: match.index, url });
    }
    match = inlineImagePattern.exec(cleaned);
  }

  // 2. Reference-style Markdown images: ![alt][ref] or ![alt][]
  const refImagePattern = /!\[([^\]]*)\]\[([^\]]*)\]/g;
  match = refImagePattern.exec(cleaned);
  while (match !== null) {
    const label = (match[2] || match[1]).trim().toLowerCase();
    const url = label ? referenceDefs.get(label) : undefined;
    if (url) {
      candidates.push({ index: match.index, url });
    }
    match = refImagePattern.exec(cleaned);
  }

  // 3. HTML <img ... src="..." ...> tags
  const htmlImgPattern = /<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s"'=<>`]+))[^>]*>/gi;
  match = htmlImgPattern.exec(cleaned);
  while (match !== null) {
    const url = normalizeImageUrl(match[1] ?? match[2] ?? match[3]);
    if (url) {
      candidates.push({ index: match.index, url });
    }
    match = htmlImgPattern.exec(cleaned);
  }

  if (candidates.length === 0) return undefined;
  candidates.sort((a, b) => a.index - b.index);
  return candidates[0].url;
}

/**
 * Resolve a post's card cover with priority:
 * 1. Explicit frontmatter `cover`
 * 2. First renderable image in post body (skipped for password-protected posts)
 * 3. `undefined` (caller falls back to theme default/random cover)
 */
export function resolvePostCover(post: CoverResolvablePost): string | undefined {
  const explicitCover = post.data?.cover?.trim();
  if (explicitCover) return explicitCover;
  if (post.data?.password) return undefined;
  return extractFirstImageFromMarkdown(post.body);
}
