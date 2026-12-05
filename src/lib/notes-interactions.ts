/**
 * Client-side interactions for the Notes (随手记) page:
 * - Tag filter tabs and inline tag pills synced with `?tag=` URL param
 * - Native ImageLightbox launch for 1–9 image grids with FLIP origin geometry
 * - Copy anchor permalink with status feedback
 */

import type { LightboxOrigin } from '@lib/lightbox-flip';
import type { ImageLightboxData } from '@store/modal';

function captureOrigin(button: HTMLElement): LightboxOrigin | undefined {
  const img = button.querySelector<HTMLImageElement>('img');
  if (!img) return undefined;
  const rect = img.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return undefined;
  return {
    box: { left: rect.left, top: rect.top, width: rect.width, height: rect.height },
    naturalWidth: img.naturalWidth || rect.width,
    naturalHeight: img.naturalHeight || rect.height,
  };
}

function applyTagFilter(root: HTMLElement, selectedTag: string, syncUrl: boolean): void {
  const cards = root.querySelectorAll<HTMLElement>('[data-note-card]');
  let visibleCount = 0;

  for (const card of cards) {
    const tags = (card.dataset.noteTags ?? '').split('|').filter(Boolean);
    const matched = !selectedTag || tags.includes(selectedTag);
    card.hidden = !matched;
    if (matched) visibleCount += 1;
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-note-tag-filter]')) {
    const isActive = (btn.dataset.noteTagFilter ?? '') === selectedTag;
    btn.setAttribute('aria-pressed', String(isActive));
  }

  const empty = root.querySelector<HTMLElement>('[data-notes-empty]');
  if (empty) empty.hidden = visibleCount > 0;

  if (syncUrl) {
    const url = new URL(window.location.href);
    if (selectedTag) url.searchParams.set('tag', selectedTag);
    else url.searchParams.delete('tag');
    window.history.replaceState(null, '', url.toString());
  }
}

export function setupNotesPage(): void {
  const root = document.querySelector<HTMLElement>('[data-notes-root]');
  if (!root || root.dataset.notesReady === 'true') return;
  root.dataset.notesReady = 'true';

  // Restore initial tag filter from URL query string
  const initialTag = new URL(window.location.href).searchParams.get('tag') ?? '';
  if (initialTag) applyTagFilter(root, initialTag, false);

  root.addEventListener('click', async (event) => {
    const target = event.target as Element | null;

    // 1. Tag filter tab or inline tag chip
    const tagButton = target?.closest<HTMLButtonElement>('[data-note-tag-filter]');
    if (tagButton && root.contains(tagButton)) {
      const nextTag = tagButton.dataset.noteTagFilter ?? '';
      const currentTag = new URL(window.location.href).searchParams.get('tag') ?? '';
      const resolved = nextTag && nextTag === currentTag && tagButton.classList.contains('note-tag-chip') ? '' : nextTag;
      applyTagFilter(root, resolved, true);
      return;
    }

    // 2. Image grid lightbox trigger
    const mediaButton = target?.closest<HTMLButtonElement>('[data-note-media-item]');
    if (mediaButton && root.contains(mediaButton)) {
      const gallery = mediaButton.closest<HTMLElement>('[data-note-gallery]');
      if (!gallery) return;
      const items = [...gallery.querySelectorAll<HTMLButtonElement>('[data-note-media-item]')];
      const currentIndex = Math.max(0, items.indexOf(mediaButton));
      const images = items.map((btn) => ({
        src: btn.dataset.src ?? btn.querySelector('img')?.currentSrc ?? '',
        alt: btn.dataset.alt ?? '',
        origin: captureOrigin(btn),
      }));
      const current = images[currentIndex];
      if (!current?.src) return;
      const detail: ImageLightboxData = {
        src: current.src,
        alt: current.alt,
        images,
        currentIndex,
      };
      window.dispatchEvent(new CustomEvent<ImageLightboxData>('open-image-lightbox', { detail }));
      return;
    }

    // 3. Copy note anchor permalink
    const copyButton = target?.closest<HTMLButtonElement>('[data-note-copy-link]');
    if (copyButton && root.contains(copyButton)) {
      const hash = copyButton.dataset.noteCopyLink ?? '';
      const url = new URL(hash, window.location.href).href;
      try {
        await navigator.clipboard.writeText(url);
        copyButton.dataset.copied = 'true';
        copyButton.title = copyButton.dataset.copiedLabel ?? copyButton.title;
        window.setTimeout(() => {
          delete copyButton.dataset.copied;
          copyButton.title = copyButton.dataset.copyLabel ?? copyButton.title;
        }, 1600);
      } catch {
        window.location.hash = hash;
      }
    }
  });
}
