import yaml from 'js-yaml';

export interface ParsedNoteArgs {
  text: string;
  mood?: string;
  location?: string;
  tags: string[];
  images: string[];
  pinned: boolean;
  draft: boolean;
  slug?: string;
  date?: string;
  link?: string;
  linkTitle?: string;
  help: boolean;
}

export interface NoteFrontmatterDraft {
  date: string;
  mood?: string;
  location?: string;
  pinned?: boolean;
  draft?: boolean;
  tags?: string[];
  images?: Array<string | { src: string; alt?: string }>;
  link?: { url: string; title?: string };
}

/**
 * Format a Date in local wall-clock time as `YYYY-MM-DD HH:mm:ss` for Astro content schema.
 */
export function formatLocalDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/**
 * Format a safe filename for a note (`YYYY-MM-DD-HHmmss[-slug].md`).
 */
export function buildNoteFilename(date: Date, slug?: string): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  const cleanSlug = (slug ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleanSlug ? `${stamp}-${cleanSlug}.md` : `${stamp}.md`;
}

/**
 * Parse CLI arguments for `pnpm note`.
 */
export function parseNoteCliArgs(argv: readonly string[]): ParsedNoteArgs {
  const positional: string[] = [];
  let mood: string | undefined;
  let location: string | undefined;
  const tags: string[] = [];
  const images: string[] = [];
  let pinned = false;
  let draft = false;
  let slug: string | undefined;
  let date: string | undefined;
  let link: string | undefined;
  let linkTitle: string | undefined;
  let help = false;

  const splitList = (raw: string) =>
    raw
      .split(/[,，]/)
      .map((item) => item.trim())
      .filter(Boolean);

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      help = true;
    } else if (arg === '--pinned' || arg === '-p') {
      pinned = true;
    } else if (arg === '--draft' || arg === '-d') {
      draft = true;
    } else if ((arg === '--mood' || arg === '-m') && argv[i + 1]) {
      mood = argv[++i].trim();
    } else if ((arg === '--location' || arg === '-l') && argv[i + 1]) {
      location = argv[++i].trim();
    } else if ((arg === '--tags' || arg === '-t') && argv[i + 1]) {
      tags.push(...splitList(argv[++i]));
    } else if ((arg === '--images' || arg === '-i') && argv[i + 1]) {
      images.push(...splitList(argv[++i]));
    } else if (arg === '--slug' && argv[i + 1]) {
      slug = argv[++i].trim();
    } else if (arg === '--date' && argv[i + 1]) {
      date = argv[++i].trim();
    } else if (arg === '--link' && argv[i + 1]) {
      link = argv[++i].trim();
    } else if (arg === '--link-title' && argv[i + 1]) {
      linkTitle = argv[++i].trim();
    } else if (!arg.startsWith('-')) {
      positional.push(arg);
    }
  }

  return {
    text: positional.join(' ').trim(),
    mood: mood || undefined,
    location: location || undefined,
    tags: [...new Set(tags)],
    images: images.slice(0, 9),
    pinned,
    draft,
    slug: slug || undefined,
    date: date || undefined,
    link: link || undefined,
    linkTitle: linkTitle || undefined,
    help,
  };
}

/**
 * Serialize a note's frontmatter and Markdown body into a complete `.md` document.
 */
export function serializeNoteMarkdown(frontmatter: NoteFrontmatterDraft, body: string): string {
  const data: Record<string, unknown> = { date: frontmatter.date };
  if (frontmatter.pinned) data.pinned = true;
  if (frontmatter.draft) data.draft = true;
  if (frontmatter.mood) data.mood = frontmatter.mood;
  if (frontmatter.location) data.location = frontmatter.location;
  if (frontmatter.tags?.length) data.tags = frontmatter.tags;
  if (frontmatter.images?.length) data.images = frontmatter.images.slice(0, 9);
  if (frontmatter.link?.url) {
    data.link = frontmatter.link.title
      ? { url: frontmatter.link.url, title: frontmatter.link.title }
      : { url: frontmatter.link.url };
  }

  const dumped = yaml.dump(data, { lineWidth: 120, noRefs: true }).trimEnd();
  const cleanBody = body.trim();
  return cleanBody ? `---\n${dumped}\n---\n\n${cleanBody}\n` : `---\n${dumped}\n---\n`;
}
