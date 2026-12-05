import { getCollection } from 'astro:content';
import type { NoteEntry } from '@/types/note';
import { sortNotes } from './notes-utils';

export {
  collectNoteTags,
  extractNoteExcerpt,
  formatNoteAnchorId,
  getNoteImageGridLayout,
  MAX_NOTE_IMAGES,
  normalizeNoteImages,
  sortNotes,
} from './notes-utils';

/**
 * Fetch all visible notes (excluding drafts in production), sorted with pinned first then newest first.
 */
export async function getVisibleNotes(): Promise<NoteEntry[]> {
  const entries = await getCollection('notes', ({ data }) => (import.meta.env.PROD ? data.draft !== true : true));
  return sortNotes(entries);
}

/**
 * Fetch the top visible note (pinned or latest) for the homepage ticker strip.
 */
export async function getLatestNote(): Promise<NoteEntry | null> {
  const notes = await getVisibleNotes();
  return notes[0] ?? null;
}
