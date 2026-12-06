import { buildShareCardFilename, computeShareCardMetrics, type ShareCardPayload } from '@lib/share-card-layout';

const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'PingFang SC', 'Hiragino Sans GB', 'Noto Sans CJK SC', 'Microsoft YaHei', 'Segoe UI', sans-serif";
const MONO_STACK = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

/**
 * Render a minimalist slate-and-cobalt shareable PNG card directly in the browser via Canvas 2D.
 */
export async function renderShareCardPng(payload: ShareCardPayload): Promise<Blob> {
  const metrics = computeShareCardMetrics(payload);
  const dark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');

  const canvas = document.createElement('canvas');
  canvas.width = metrics.width;
  canvas.height = metrics.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const palette = dark
    ? {
        frameTop: '#020617',
        frameBottom: '#0f172a',
        cardBg: '#0f172a',
        cardBorder: 'rgba(148, 163, 184, 0.22)',
        ink: '#f8fafc',
        body: '#cbd5e1',
        muted: '#94a3b8',
        pillBg: 'rgba(59, 130, 246, 0.16)',
        pillInk: '#93c5fd',
        divider: 'rgba(148, 163, 184, 0.2)',
      }
    : {
        frameTop: '#e2e8f0',
        frameBottom: '#f1f5f9',
        cardBg: '#ffffff',
        cardBorder: 'rgba(15, 23, 42, 0.1)',
        ink: '#0f172a',
        body: '#334155',
        muted: '#64748b',
        pillBg: 'rgba(37, 99, 235, 0.09)',
        pillInk: '#1d4ed8',
        divider: 'rgba(15, 23, 42, 0.1)',
      };

  // Outer backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, metrics.width, metrics.height);
  bgGrad.addColorStop(0, palette.frameTop);
  bgGrad.addColorStop(1, palette.frameBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, metrics.width, metrics.height);

  // Subtle geometric dot grid on backdrop
  ctx.fillStyle = dark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(15, 23, 42, 0.07)';
  for (let gx = 28; gx < metrics.width; gx += 36) {
    for (let gy = 28; gy < metrics.height; gy += 36) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Main card container
  const pad = 56;
  const cardX = pad;
  const cardY = pad;
  const cardW = metrics.width - pad * 2;
  const cardH = metrics.height - pad * 2;

  ctx.save();
  ctx.shadowColor = dark ? 'rgba(2, 6, 23, 0.65)' : 'rgba(15, 23, 42, 0.12)';
  ctx.shadowBlur = 42;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = palette.cardBg;
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.strokeStyle = palette.cardBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top cobalt-indigo accent ribbon clipped to card radius
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.clip();
  const accentGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY);
  accentGrad.addColorStop(0, '#2563eb');
  accentGrad.addColorStop(1, '#4f46e5');
  ctx.fillStyle = accentGrad;
  ctx.fillRect(cardX, cardY, cardW, 10);
  ctx.restore();

  const innerX = cardX + 68;
  const innerRight = cardX + cardW - 68;
  let y = cardY + 86;

  // Header: site badge + date
  ctx.fillStyle = '#2563eb';
  drawRoundedRect(ctx, innerX, y - 24, 10, 32, 5);
  ctx.fill();

  ctx.fillStyle = palette.ink;
  ctx.font = `700 30px ${FONT_STACK}`;
  ctx.fillText(payload.siteName || 'TechLog', innerX + 24, y + 2);

  ctx.fillStyle = palette.muted;
  ctx.font = `500 22px ${MONO_STACK}`;
  const dateWidth = ctx.measureText(payload.date).width;
  ctx.fillText(payload.date, innerRight - dateWidth, y);

  y += 42;

  // Subtitle row for author / mood / location
  const metaParts = [payload.author, payload.mood, payload.location].filter(Boolean).join('  ·  ');
  if (metaParts) {
    ctx.fillStyle = palette.muted;
    ctx.font = `500 23px ${FONT_STACK}`;
    ctx.fillText(metaParts, innerX, y);
    y += 52;
  } else {
    y += 28;
  }

  // Optional title (articles)
  if (metrics.titleLines.length > 0) {
    ctx.fillStyle = palette.ink;
    ctx.font = `700 44px ${FONT_STACK}`;
    for (const line of metrics.titleLines) {
      ctx.fillText(line, innerX, y);
      y += 62;
    }
    y += 18;
  }

  // Body paragraphs
  ctx.fillStyle = palette.body;
  ctx.font = `400 30px ${FONT_STACK}`;
  for (const line of metrics.bodyLines) {
    if (line === '') {
      y += 24;
      continue;
    }
    ctx.fillText(line, innerX, y);
    y += 50;
  }

  // Tags row
  if (metrics.tags.length > 0) {
    y += 18;
    let tagX = innerX;
    ctx.font = `600 21px ${FONT_STACK}`;
    for (const tag of metrics.tags) {
      const label = `#${tag}`;
      const textW = ctx.measureText(label).width;
      const pillW = textW + 28;
      if (tagX + pillW > innerRight) break;
      drawRoundedRect(ctx, tagX, y - 28, pillW, 38, 19);
      ctx.fillStyle = palette.pillBg;
      ctx.fill();
      ctx.fillStyle = palette.pillInk;
      ctx.fillText(label, tagX + 14, y - 2);
      tagX += pillW + 12;
    }
  }

  // Footer divider + URL
  const footerY = cardY + cardH - 72;
  ctx.strokeStyle = palette.divider;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(innerX, footerY - 36);
  ctx.lineTo(innerRight, footerY - 36);
  ctx.stroke();

  const cleanUrl = payload.url.replace(/^https?:\/\//, '');
  const trimmedUrl = cleanUrl.length > 56 ? `${cleanUrl.slice(0, 55)}…` : cleanUrl;
  ctx.fillStyle = palette.muted;
  ctx.font = `500 20px ${MONO_STACK}`;
  ctx.fillText(trimmedUrl, innerX, footerY + 6);

  const badgeText = payload.kind === 'note' ? 'NOTES' : 'ARTICLE';
  const badgeW = ctx.measureText(badgeText).width;
  ctx.fillStyle = palette.pillInk;
  ctx.font = `700 18px ${MONO_STACK}`;
  ctx.fillText(badgeText, innerRight - badgeW, footerY + 5);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to export share card PNG'));
    }, 'image/png');
  });
}

/**
 * Render and trigger a PNG download for a note or article share card.
 */
export async function downloadShareCard(payload: ShareCardPayload): Promise<void> {
  const blob = await renderShareCardPng(payload);
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = buildShareCardFilename(payload.kind, payload.title ?? '', payload.date);
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
