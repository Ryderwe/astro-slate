/**
 * Client-side interactions for the Notes (随手记) page:
 * - Tag filter tabs and inline tag pills synced with `?tag=` URL param
 * - Instant keyword search synced with `?q=` URL param
 * - Progressive "Load More" pagination (auto-expands for hash anchors)
 * - Native ImageLightbox launch for 1–9 image grids with FLIP origin geometry
 * - Copy anchor permalink with status feedback
 */

import { DEFAULT_NOTES_PAGE_SIZE, matchesNoteFilters } from '@lib/content/notes-utils';
import type { LightboxOrigin } from '@lib/lightbox-flip';
import type { ImageLightboxData } from '@store/modal';

interface NotesFilterState {
  tag: string;
  query: string;
  limit: number;
}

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

function applyNotesView(root: HTMLElement, state: NotesFilterState, syncUrl: boolean): void {
  const cards = [...root.querySelectorAll<HTMLElement>('[data-note-card]')];
  const matchedCards: HTMLElement[] = [];

  for (const card of cards) {
    const tags = (card.dataset.noteTags ?? '').split('|').filter(Boolean);
    const searchText = card.dataset.noteSearch ?? '';
    if (matchesNoteFilters({ tags, searchText }, state.tag, state.query)) {
      matchedCards.push(card);
    } else {
      card.hidden = true;
    }
  }

  // If the URL targets a specific note anchor beyond the current page limit, reveal through it
  const targetHash = window.location.hash.replace(/^#/, '');
  let effectiveLimit = state.limit;
  if (targetHash) {
    const anchorIndex = matchedCards.findIndex((card) => card.id === targetHash);
    if (anchorIndex >= effectiveLimit) {
      effectiveLimit = anchorIndex + 1;
      state.limit = effectiveLimit;
    }
  }

  let shownCount = 0;
  for (let i = 0; i < matchedCards.length; i += 1) {
    const visible = i < effectiveLimit;
    matchedCards[i].hidden = !visible;
    if (visible) shownCount += 1;
  }

  for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-note-tag-filter]')) {
    const isActive = (btn.dataset.noteTagFilter ?? '') === state.tag;
    btn.setAttribute('aria-pressed', String(isActive));
  }

  const pagination = root.querySelector<HTMLElement>('[data-notes-pagination]');
  if (pagination) {
    const hasMore = shownCount < matchedCards.length;
    pagination.hidden = !hasMore;
    const status = pagination.querySelector<HTMLElement>('[data-notes-status]');
    const template = pagination.dataset.showingTemplate ?? '{shown} / {total}';
    if (status) {
      status.textContent = template.replace('{shown}', String(shownCount)).replace('{total}', String(matchedCards.length));
    }
  }

  const empty = root.querySelector<HTMLElement>('[data-notes-empty]');
  if (empty) {
    const isFiltered = Boolean(state.tag || state.query.trim());
    empty.hidden = matchedCards.length > 0;
    empty.textContent = isFiltered
      ? (empty.dataset.noMatchText ?? empty.textContent)
      : (empty.dataset.emptyText ?? empty.textContent);
  }

  if (syncUrl) {
    const url = new URL(window.location.href);
    if (state.tag) url.searchParams.set('tag', state.tag);
    else url.searchParams.delete('tag');
    if (state.query.trim()) url.searchParams.set('q', state.query.trim());
    else url.searchParams.delete('q');
    window.history.replaceState(null, '', url.toString());
  }
}

export function setupNotesPage(): void {
  const root = document.querySelector<HTMLElement>('[data-notes-root]');
  if (!root || root.dataset.notesReady === 'true') return;
  root.dataset.notesReady = 'true';

  const pageSize = Math.max(1, Number(root.dataset.pageSize) || DEFAULT_NOTES_PAGE_SIZE);
  const url = new URL(window.location.href);
  const state: NotesFilterState = {
    tag: url.searchParams.get('tag') ?? '',
    query: url.searchParams.get('q') ?? '',
    limit: pageSize,
  };

  const searchInput = root.querySelector<HTMLInputElement>('[data-notes-search]');
  if (searchInput) {
    if (state.query) searchInput.value = state.query;
    searchInput.addEventListener('input', () => {
      state.query = searchInput.value;
      state.limit = pageSize;
      applyNotesView(root, state, true);
    });
  }

  applyNotesView(root, state, false);

  root.addEventListener('click', async (event) => {
    const target = event.target as Element | null;

    // 1. Tag filter tab or inline tag chip
    const tagButton = target?.closest<HTMLButtonElement>('[data-note-tag-filter]');
    if (tagButton && root.contains(tagButton)) {
      const nextTag = tagButton.dataset.noteTagFilter ?? '';
      const resolved = nextTag && nextTag === state.tag && tagButton.classList.contains('note-tag-chip') ? '' : nextTag;
      state.tag = resolved;
      state.limit = pageSize;
      applyNotesView(root, state, true);
      return;
    }

    // 2. Load More pagination
    const loadMoreButton = target?.closest<HTMLButtonElement>('[data-notes-load-more]');
    if (loadMoreButton && root.contains(loadMoreButton)) {
      state.limit += pageSize;
      applyNotesView(root, state, false);
      return;
    }

    // 3. Image grid lightbox trigger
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

    // 4. Export note as share card PNG
    const shareButton = target?.closest<HTMLButtonElement>('[data-note-share-card]');
    if (shareButton && root.contains(shareButton)) {
      if (shareButton.dataset.busy === 'true') return;
      shareButton.dataset.busy = 'true';
      try {
        const { downloadShareCard } = await import('@lib/share-card');
        const hash = shareButton.dataset.shareAnchor ?? '';
        const shareUrl = new URL(hash, window.location.href).href;
        await downloadShareCard({
          kind: 'note',
          author: shareButton.dataset.shareAuthor ?? '',
          siteName: shareButton.dataset.shareSite ?? document.title,
          date: shareButton.dataset.shareDate ?? '',
          mood: shareButton.dataset.shareMood || undefined,
          location: shareButton.dataset.shareLocation || undefined,
          tags: (shareButton.dataset.shareTags ?? '').split('|').filter(Boolean),
          body: shareButton.dataset.shareBody ?? '',
          url: shareUrl,
        });
        shareButton.dataset.copied = 'true';
        shareButton.title = shareButton.dataset.shareDoneLabel ?? shareButton.title;
        window.setTimeout(() => {
          delete shareButton.dataset.copied;
          shareButton.title = shareButton.dataset.shareLabel ?? shareButton.title;
        }, 1600);
      } catch (error) {
        console.error('[Notes] Failed to export share card:', error);
      } finally {
        delete shareButton.dataset.busy;
      }
      return;
    }

    // 5. Copy note anchor permalink
    const copyButton = target?.closest<HTMLButtonElement>('[data-note-copy-link]');
    if (copyButton && root.contains(copyButton)) {
      const hash = copyButton.dataset.noteCopyLink ?? '';
      const permalink = new URL(hash, window.location.href).href;
      try {
        await navigator.clipboard.writeText(permalink);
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
