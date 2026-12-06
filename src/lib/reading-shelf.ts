/**
 * Client-side controller for the Reading Bookshelf Cabinet (/reading):
 * - Dynamically packs visible books onto realistic horizontal cabinet shelves
 *   according to viewport breakpoints (4 / 3 / 2 per shelf) with zero awkward gaps
 * - Syncs `?type=`, `?status=`, `?source=`, and `?view=` URL params
 * - Opens a rich Book Detail modal when clicking a book on the shelf
 */

interface BookHighlight {
  text: string;
  note?: string;
  chapter?: string;
}

interface BookDetailPayload {
  title: string;
  creator?: string;
  typeLabel: string;
  status: string;
  statusLabel: string;
  source: string;
  sourceLabel: string;
  date?: string;
  rating?: number;
  progress?: number;
  duration?: string;
  note?: string;
  link?: string;
  cover?: string;
  tone: string;
  tags: string[];
  highlights: BookHighlight[];
}

function getShelfColumns(width: number): number {
  if (width <= 540) return 2;
  if (width <= 960) return 3;
  return 4;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function renderStarsHtml(rating: number): string {
  return Array.from({ length: 5 }, (_, idx) => {
    const filled = idx < rating;
    return `<span class="${filled ? 'reading-modal-star-on' : 'reading-modal-star-off'}" aria-hidden="true">★</span>`;
  }).join('');
}

function layoutCabinetShelves(root: HTMLElement, visibleCards: HTMLElement[]): void {
  const container = root.querySelector<HTMLElement>('[data-reading-items]');
  if (!container) return;

  const isShelf = root.dataset.view !== 'list';

  // Unwrap any previously created shelf rows back into the container
  const existingRows = [...container.querySelectorAll<HTMLElement>('[data-shelf-row]')];
  if (existingRows.length > 0) {
    const allCards = [...container.querySelectorAll<HTMLElement>('[data-reading-card]')];
    // Preserve original DOM order using data-reading-order
    allCards.sort((a, b) => Number(a.dataset.readingOrder ?? 0) - Number(b.dataset.readingOrder ?? 0));
    for (const row of existingRows) row.remove();
    for (const card of allCards) container.appendChild(card);
  }

  if (!isShelf || visibleCards.length === 0) return;

  const cols = getShelfColumns(container.clientWidth || window.innerWidth);
  const fragment = document.createDocumentFragment();

  for (let i = 0; i < visibleCards.length; i += cols) {
    const slice = visibleCards.slice(i, i + cols);
    const row = document.createElement('div');
    row.className = 'bookshelf-row';
    row.dataset.shelfRow = 'true';

    const stage = document.createElement('div');
    stage.className = 'bookshelf-row-books';
    stage.style.setProperty('--shelf-cols', String(cols));
    for (const card of slice) {
      stage.appendChild(card);
    }

    const plank = document.createElement('div');
    plank.className = 'bookshelf-plank';
    plank.setAttribute('aria-hidden', 'true');

    row.appendChild(stage);
    row.appendChild(plank);
    fragment.appendChild(row);
  }

  container.prepend(fragment);
}

function openBookModal(modal: HTMLElement, payload: BookDetailPayload): void {
  const body = modal.querySelector<HTMLElement>('[data-book-modal-body]');
  if (!body) return;

  const coverHtml = payload.cover
    ? `<img src="${escapeHtml(payload.cover)}" alt="${escapeHtml(payload.title)}" class="reading-modal-cover-img" referrerpolicy="no-referrer" />`
    : `<div class="reading-cover-fallback" data-tone="${escapeHtml(payload.tone)}">
        <span class="reading-cover-spine"></span>
        <span class="reading-cover-badge-type">${escapeHtml(payload.typeLabel)}</span>
        <span class="reading-cover-title">${escapeHtml(payload.title)}</span>
        ${payload.creator ? `<span class="reading-cover-author">${escapeHtml(payload.creator)}</span>` : ''}
      </div>`;

  const progressHtml =
    payload.progress !== undefined
      ? `<div class="reading-modal-progress">
          <div class="reading-modal-progress-head">
            <span>${payload.progress}%</span>
            ${payload.duration ? `<span>${escapeHtml(payload.duration)}</span>` : ''}
          </div>
          <div class="reading-modal-progress-track">
            <div class="reading-modal-progress-fill" style="width:${payload.progress}%"></div>
          </div>
        </div>`
      : payload.duration
        ? `<div class="reading-modal-duration">${escapeHtml(payload.duration)}</div>`
        : '';

  const tagsHtml =
    payload.tags.length > 0
      ? `<div class="reading-modal-tags">${payload.tags.map((tag) => `<span class="reading-tag">#${escapeHtml(tag)}</span>`).join('')}</div>`
      : '';

  const highlightsHtml =
    payload.highlights.length > 0
      ? `<div class="reading-modal-highlights">
          <ul class="reading-highlights-list">
            ${payload.highlights
              .map(
                (hl) => `<li class="reading-highlight-item">
                  <blockquote class="reading-highlight-quote">${escapeHtml(hl.text)}</blockquote>
                  ${hl.note ? `<p class="reading-highlight-note">${escapeHtml(hl.note)}</p>` : ''}
                  ${hl.chapter ? `<span class="reading-highlight-chapter">${escapeHtml(hl.chapter)}</span>` : ''}
                </li>`,
              )
              .join('')}
          </ul>
        </div>`
      : '';

  const linkHtml = payload.link
    ? `<a href="${escapeHtml(payload.link)}" class="reading-modal-link" ${
        payload.link.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''
      }>${escapeHtml(payload.link)}</a>`
    : '';

  body.innerHTML = `
    <div class="reading-modal-hero">
      <div class="reading-modal-cover reading-cover-stage" data-tone="${escapeHtml(payload.tone)}">
        ${coverHtml}
      </div>
      <div class="reading-modal-info">
        <div class="reading-modal-badges">
          <span class="reading-status-badge" data-status="${escapeHtml(payload.status)}">${escapeHtml(payload.statusLabel)}</span>
          ${payload.source === 'weread' ? `<span class="reading-weread-tag">${escapeHtml(payload.sourceLabel)}</span>` : ''}
          <span class="reading-modal-type">${escapeHtml(payload.typeLabel)}</span>
          ${payload.date ? `<span class="reading-date">${escapeHtml(payload.date)}</span>` : ''}
        </div>
        <h3 class="reading-modal-title">${escapeHtml(payload.title)}</h3>
        ${payload.creator ? `<p class="reading-modal-creator">${escapeHtml(payload.creator)}</p>` : ''}
        ${payload.rating !== undefined ? `<div class="reading-modal-stars" aria-label="${payload.rating} / 5">${renderStarsHtml(payload.rating)}</div>` : ''}
        ${progressHtml}
        ${tagsHtml}
        ${linkHtml}
      </div>
    </div>
    ${payload.note ? `<p class="reading-modal-note">${escapeHtml(payload.note)}</p>` : ''}
    ${highlightsHtml}
  `;

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
  modal.querySelector<HTMLButtonElement>('[data-book-modal-close]')?.focus();
}

function closeBookModal(modal: HTMLElement): void {
  if (modal.hidden) return;
  modal.hidden = true;
  document.body.style.overflow = '';
}

export function setupReadingPage(): void {
  const root = document.querySelector<HTMLElement>('[data-reading-root]');
  if (!root || root.dataset.readingReady === 'true') return;
  root.dataset.readingReady = 'true';

  const modal = root.querySelector<HTMLElement>('[data-book-modal]');
  const params = new URL(window.location.href).searchParams;
  let selectedType = params.get('type') ?? '';
  let selectedStatus = params.get('status') ?? '';
  let selectedSource = params.get('source') ?? '';
  let selectedView = params.get('view') === 'list' ? 'list' : 'shelf';

  const getAllCards = () =>
    [...root.querySelectorAll<HTMLElement>('[data-reading-card]')].sort(
      (a, b) => Number(a.dataset.readingOrder ?? 0) - Number(b.dataset.readingOrder ?? 0),
    );

  const applyState = (syncUrl: boolean) => {
    root.dataset.view = selectedView;
    const allCards = getAllCards();
    const visibleCards: HTMLElement[] = [];

    for (const card of allCards) {
      const matchType = !selectedType || card.dataset.readingType === selectedType;
      const matchStatus = !selectedStatus || card.dataset.readingStatus === selectedStatus;
      const matchSource = !selectedSource || card.dataset.readingSource === selectedSource;
      const shown = matchType && matchStatus && matchSource;
      card.hidden = !shown;
      if (shown) visibleCards.push(card);
    }

    layoutCabinetShelves(root, visibleCards);

    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-reading-type]')) {
      btn.setAttribute('aria-pressed', String((btn.dataset.readingType ?? '') === selectedType));
    }
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-reading-status]')) {
      btn.setAttribute('aria-pressed', String((btn.dataset.readingStatus ?? '') === selectedStatus));
    }
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-reading-source]')) {
      btn.setAttribute('aria-pressed', String((btn.dataset.readingSource ?? '') === selectedSource));
    }
    for (const btn of root.querySelectorAll<HTMLButtonElement>('[data-reading-view]')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.readingView === selectedView));
    }

    const empty = root.querySelector<HTMLElement>('[data-reading-empty]');
    if (empty) empty.hidden = visibleCards.length > 0;

    if (syncUrl) {
      const url = new URL(window.location.href);
      if (selectedType) url.searchParams.set('type', selectedType);
      else url.searchParams.delete('type');
      if (selectedStatus) url.searchParams.set('status', selectedStatus);
      else url.searchParams.delete('status');
      if (selectedSource) url.searchParams.set('source', selectedSource);
      else url.searchParams.delete('source');
      if (selectedView === 'list') url.searchParams.set('view', 'list');
      else url.searchParams.delete('view');
      window.history.replaceState(null, '', url.toString());
    }
  };

  applyState(false);

  // Reflow shelves smoothly when viewport crosses breakpoint
  let lastCols = getShelfColumns(root.querySelector<HTMLElement>('[data-reading-items]')?.clientWidth || window.innerWidth);
  const handleResize = () => {
    if (selectedView !== 'shelf') return;
    const nextCols = getShelfColumns(root.querySelector<HTMLElement>('[data-reading-items]')?.clientWidth || window.innerWidth);
    if (nextCols !== lastCols) {
      lastCols = nextCols;
      applyState(false);
    }
  };
  window.addEventListener('resize', handleResize);

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && modal && !modal.hidden) {
      closeBookModal(modal);
    }
  };
  window.addEventListener('keydown', handleKeyDown);

  document.addEventListener(
    'astro:before-swap',
    () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', handleKeyDown);
      if (modal) closeBookModal(modal);
    },
    { once: true },
  );

  root.addEventListener('click', (event) => {
    const target = event.target as Element | null;

    if (modal && !modal.hidden) {
      if (target?.closest('[data-book-modal-close]') || target === modal) {
        closeBookModal(modal);
        return;
      }
    }

    const viewBtn = target?.closest<HTMLButtonElement>('[data-reading-view]');
    if (viewBtn && root.contains(viewBtn)) {
      selectedView = viewBtn.dataset.readingView === 'list' ? 'list' : 'shelf';
      applyState(true);
      return;
    }
    const typeBtn = target?.closest<HTMLButtonElement>('[data-reading-type]');
    if (typeBtn && root.contains(typeBtn)) {
      selectedType = typeBtn.dataset.readingType ?? '';
      applyState(true);
      return;
    }
    const statusBtn = target?.closest<HTMLButtonElement>('[data-reading-status]');
    if (statusBtn && root.contains(statusBtn)) {
      selectedStatus = statusBtn.dataset.readingStatus ?? '';
      applyState(true);
      return;
    }
    const sourceBtn = target?.closest<HTMLButtonElement>('[data-reading-source]');
    if (sourceBtn && root.contains(sourceBtn)) {
      selectedSource = sourceBtn.dataset.readingSource ?? '';
      applyState(true);
      return;
    }

    // In shelf view, clicking a book cover or book card opens the Book Inspector modal
    if (selectedView === 'shelf' && modal) {
      if (target?.closest('a, summary, details')) return;
      const card = target?.closest<HTMLElement>('[data-reading-card]');
      if (card && root.contains(card) && card.dataset.bookDetail) {
        try {
          const payload = JSON.parse(card.dataset.bookDetail) as BookDetailPayload;
          openBookModal(modal, payload);
        } catch {
          // Ignore malformed JSON
        }
      }
    }
  });
}
