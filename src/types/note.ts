import type { CollectionEntry } from 'astro:content';

export interface NoteImage {
  src: string;
  alt: string;
}

export type NoteImageInput = string | { src: string; alt?: string };

export type NoteGridLayout = 'none' | 'single' | 'grid-2' | 'grid-3';

export interface NoteSchema {
  date: Date;
  images?: NoteImageInput[];
  tags?: string[];
  location?: string;
  mood?: string;
  pinned?: boolean;
  draft?: boolean;
}

export interface NoteTagCount {
  tag: string;
  count: number;
}

export type NoteEntry = CollectionEntry<'notes'>;
