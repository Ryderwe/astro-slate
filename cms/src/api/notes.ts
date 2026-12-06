/**
 * CMS Notes API Handlers
 *
 * Local CRUD and WebP image upload endpoints for `src/content/notes/`.
 */

import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import type { Context } from 'hono';
import sharp from 'sharp';
import { buildNoteFilename, formatLocalDateTime, serializeNoteMarkdown } from '../../../scripts/lib/note-cli';

type AppVariables = {
  projectRoot: string;
};

type CMSContext = Context<{ Variables: AppVariables }>;

interface CMSNoteItem {
  id: string;
  date: string;
  body: string;
  mood?: string;
  location?: string;
  tags: string[];
  images: Array<{ src: string; alt: string }>;
  pinned: boolean;
  draft: boolean;
}

function resolveSafeNotePath(projectRoot: string, noteId: string): string | null {
  if (!noteId || noteId.includes('..') || path.isAbsolute(noteId)) return null;
  const notesDir = path.resolve(projectRoot, 'src', 'content', 'notes');
  const fullPath = path.resolve(notesDir, noteId);
  if (!fullPath.startsWith(`${notesDir}${path.sep}`)) return null;
  return fullPath;
}

function normalizeImages(raw: unknown): Array<{ src: string; alt: string }> {
  if (!Array.isArray(raw)) return [];
  const items: Array<{ src: string; alt: string }> = [];
  for (const entry of raw) {
    if (items.length >= 9) break;
    if (typeof entry === 'string' && entry.trim()) {
      items.push({ src: entry.trim(), alt: '' });
    } else if (entry && typeof entry === 'object' && 'src' in entry && typeof entry.src === 'string') {
      const src = entry.src.trim();
      if (src) items.push({ src, alt: 'alt' in entry && typeof entry.alt === 'string' ? entry.alt.trim() : '' });
    }
  }
  return items;
}

export async function listNotesHandler(c: CMSContext) {
  const projectRoot = c.get('projectRoot');
  const notesDir = path.join(projectRoot, 'src', 'content', 'notes');
  if (!fs.existsSync(notesDir)) {
    return c.json({ notes: [] });
  }

  const files = fs
    .readdirSync(notesDir)
    .filter((file) => /\.(md|mdx)$/i.test(file))
    .sort()
    .reverse();

  const notes: CMSNoteItem[] = [];
  for (const file of files) {
    const raw = fs.readFileSync(path.join(notesDir, file), 'utf-8');
    const parsed = matter(raw);
    const rawDate = parsed.data.date;
    const dateStr = rawDate instanceof Date ? formatLocalDateTime(rawDate) : typeof rawDate === 'string' ? rawDate : '';
    notes.push({
      id: file,
      date: dateStr,
      body: parsed.content.trim(),
      mood: typeof parsed.data.mood === 'string' ? parsed.data.mood : undefined,
      location: typeof parsed.data.location === 'string' ? parsed.data.location : undefined,
      tags: Array.isArray(parsed.data.tags) ? parsed.data.tags.map(String) : [],
      images: normalizeImages(parsed.data.images),
      pinned: Boolean(parsed.data.pinned),
      draft: Boolean(parsed.data.draft),
    });
  }

  notes.sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.date.localeCompare(a.date));
  return c.json({ notes });
}

export async function createNoteHandler(c: CMSContext) {
  const projectRoot = c.get('projectRoot');
  const body = (await c.req.json()) as {
    content?: string;
    mood?: string;
    location?: string;
    tags?: string[];
    images?: Array<string | { src: string; alt?: string }>;
    pinned?: boolean;
    draft?: boolean;
    link?: { url: string; title?: string };
  };

  const text = (body.content ?? '').trim();
  const images = Array.isArray(body.images) ? body.images.slice(0, 9) : [];
  if (!text && images.length === 0) {
    return c.json({ error: 'Content or at least one image is required' }, 400);
  }

  const now = new Date();
  const filename = buildNoteFilename(now);
  const markdown = serializeNoteMarkdown(
    {
      date: formatLocalDateTime(now),
      mood: body.mood?.trim() || undefined,
      location: body.location?.trim() || undefined,
      tags: body.tags?.map((t) => t.trim()).filter(Boolean),
      images: images.length ? images : undefined,
      pinned: body.pinned || undefined,
      draft: body.draft || undefined,
      link: body.link?.url?.trim() ? { url: body.link.url.trim(), title: body.link.title?.trim() || undefined } : undefined,
    },
    text,
  );

  const notesDir = path.join(projectRoot, 'src', 'content', 'notes');
  fs.mkdirSync(notesDir, { recursive: true });
  fs.writeFileSync(path.join(notesDir, filename), markdown, 'utf-8');
  return c.json({ id: filename });
}

export async function uploadNoteImageHandler(c: CMSContext) {
  const projectRoot = c.get('projectRoot');
  const payload = (await c.req.json()) as { dataUrl?: string };
  const dataUrl = payload.dataUrl ?? '';
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif|avif);base64,(.+)$/i);
  if (!match) {
    return c.json({ error: 'Invalid image payload' }, 400);
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.length > 12 * 1024 * 1024) {
    return c.json({ error: 'Image exceeds 12MB limit' }, 413);
  }

  const outDir = path.join(projectRoot, 'public', 'img', 'notes');
  fs.mkdirSync(outDir, { recursive: true });
  const stamp = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const filename = `${stamp}.webp`;
  await sharp(buffer)
    .rotate()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84 })
    .toFile(path.join(outDir, filename));

  return c.json({ src: `/img/notes/${filename}` });
}

export async function toggleNotePinHandler(c: CMSContext) {
  const projectRoot = c.get('projectRoot');
  const { noteId } = (await c.req.json()) as { noteId?: string };
  const target = noteId ? resolveSafeNotePath(projectRoot, noteId) : null;
  if (!target || !fs.existsSync(target)) {
    return c.json({ error: 'Note not found' }, 404);
  }

  const parsed = matter(fs.readFileSync(target, 'utf-8'));
  const nextPinned = !parsed.data.pinned;
  if (nextPinned) parsed.data.pinned = true;
  else delete parsed.data.pinned;

  const updated = matter.stringify(parsed.content, parsed.data);
  fs.writeFileSync(target, updated, 'utf-8');
  return c.json({ pinned: nextPinned });
}

export async function deleteNoteHandler(c: CMSContext) {
  const projectRoot = c.get('projectRoot');
  const { noteId } = (await c.req.json()) as { noteId?: string };
  const target = noteId ? resolveSafeNotePath(projectRoot, noteId) : null;
  if (!target || !fs.existsSync(target)) {
    return c.json({ error: 'Note not found' }, 404);
  }
  fs.unlinkSync(target);
  return c.json({ deleted: true });
}
