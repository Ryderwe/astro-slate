import rss from '@astrojs/rss';
import { siteConfig } from '@constants/site-config';
import { extractNoteExcerpt, formatNoteAnchorId, getVisibleNotes, normalizeNoteImages } from '@lib/content/notes';
import type { APIContext } from 'astro';
import { defaultLocale, localizedPath, t } from '@/i18n';

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export async function buildNotesRssResponse(context: APIContext, locale: string): Promise<Response> {
  const { site } = context;
  if (!site) throw new Error('Missing site metadata');

  const notes = await getVisibleNotes();
  const basePath = localizedPath('/notes', locale);

  const response = await rss({
    title: `${t(locale, 'notes.title')} | ${siteConfig.title}`,
    description: t(locale, 'notes.description'),
    site,
    trailingSlash: false,
    stylesheet: '/rss/feed.xsl',
    items: notes.slice(0, 30).map((note) => {
      const anchor = formatNoteAnchorId(note.id);
      const excerpt = extractNoteExcerpt(note.body, 60) || t(locale, 'notes.title');
      const images = normalizeNoteImages(note.data.images);
      const imageTags = images
        .map((img) => {
          const absUrl = new URL(img.src, site).href;
          return `<p><img src="${escapeHtml(absUrl)}" alt="${escapeHtml(img.alt)}" /></p>`;
        })
        .join('');
      const bodyHtml = `<p>${escapeHtml(extractNoteExcerpt(note.body, 600))}</p>${imageTags}`;

      return {
        title: excerpt,
        pubDate: note.data.date,
        description: extractNoteExcerpt(note.body, 180),
        link: `${basePath}#${anchor}`,
        content: bodyHtml,
        categories: (note.data.tags ?? []).map((tag) => `tag:${tag}`),
        customData: `<guid isPermaLink="false">notes/${note.id}</guid>`,
      };
    }),
  });

  const headers = new Headers(response.headers);
  headers.set('Content-Type', 'application/xml; charset=utf-8');
  return new Response(response.body, {
    status: response.status,
    headers,
  });
}

export async function GET(context: APIContext) {
  return buildNotesRssResponse(context, defaultLocale);
}
