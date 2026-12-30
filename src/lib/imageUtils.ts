import { MEMORY_LIMITS } from './constants';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface CompressedPhotoResult {
  dataUrl: string;
  width: number;
  height: number;
}

export async function compressImageFile(file: File): Promise<CompressedPhotoResult> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Format foto harus JPG, PNG, atau WebP.');
  }
  if (file.size > 12 * 1024 * 1024) {
    throw new Error('Ukuran foto terlalu besar (maksimal 12 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImage(objectUrl);
    const maxDim = MEMORY_LIMITS.photoMaxDim;
    let targetW = img.naturalWidth;
    let targetH = img.naturalHeight;

    if (targetW > maxDim || targetH > maxDim) {
      const ratio = Math.min(maxDim / targetW, maxDim / targetH);
      targetW = Math.max(50, Math.round(targetW * ratio));
      targetH = Math.max(50, Math.round(targetH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Browser tidak mendukung pemrosesan foto.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Step down quality until data URL fits comfortably under Firestore limits.
    const qualities = [0.82, 0.72, 0.62, 0.5];
    for (const q of qualities) {
      const candidate = canvas.toDataURL('image/jpeg', q);
      if (candidate.length <= MEMORY_LIMITS.photoDataUrlMax) {
        return { dataUrl: candidate, width: targetW, height: targetH };
      }
    }

    // Extra dimension shrink fallback for extremely detailed images.
    const smallScale = 0.72;
    const smallW = Math.max(50, Math.round(targetW * smallScale));
    const smallH = Math.max(50, Math.round(targetH * smallScale));
    const smallCanvas = document.createElement('canvas');
    smallCanvas.width = smallW;
    smallCanvas.height = smallH;
    const smallCtx = smallCanvas.getContext('2d');
    if (!smallCtx) throw new Error('Gagal mengompres foto.');
    smallCtx.fillStyle = '#ffffff';
    smallCtx.fillRect(0, 0, smallW, smallH);
    smallCtx.drawImage(img, 0, 0, smallW, smallH);

    const finalDataUrl = smallCanvas.toDataURL('image/jpeg', 0.62);
    if (finalDataUrl.length > MEMORY_LIMITS.photoDataUrlMax) {
      throw new Error('Foto terlalu padat untuk disimpan. Coba pilih foto lain.');
    }
    return { dataUrl: finalDataUrl, width: smallW, height: smallH };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    img.src = src;
  });
}

function triggerDownload(href: string, filename: string): void {
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function downloadRawImage(dataUrl: string, senderName: string): void {
  const safeName = (senderName || 'anonim').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(dataUrl, `secarik-foto-${safeName}.jpg`);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) {
    let tail = current;
    while (ctx.measureText(tail).width > maxWidth && tail.length > 3) {
      tail = `${tail.slice(0, -4)}...`;
    }
    lines.push(tail);
  }
  return lines;
}

export async function downloadPolaroidCard(options: {
  dataUrl: string;
  message: string;
  senderName: string;
  caption?: string;
  dateText: string;
}): Promise<void> {
  const img = await loadImage(options.dataUrl);

  const cardW = 900;
  const padSide = 54;
  const padTop = 54;
  const photoW = cardW - padSide * 2;
  const photoH = 740;
  const footerH = 260;
  const cardH = padTop + photoH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = cardW;
  canvas.height = cardH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Gagal membuat kartu Polaroid.');

  // Warm cotton paper card base
  ctx.fillStyle = '#fffdf8';
  ctx.fillRect(0, 0, cardW, cardH);

  // Subtle outer frame border
  ctx.strokeStyle = '#dfd7c9';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, cardW - 4, cardH - 4);

  // Draw center-cropped photo
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = photoW / photoH;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (imgRatio > boxRatio) {
    sw = sh * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = sw / boxRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, padSide, padTop, photoW, photoH);

  // Inner photo hairline border
  ctx.strokeStyle = 'rgba(35, 32, 28, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(padSide, padTop, photoW, photoH);

  // Message text
  const textY = padTop + photoH + 56;
  ctx.fillStyle = '#23201c';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.textBaseline = 'top';
  const headlineText = options.caption?.trim() || options.message;
  const lines = wrapCanvasText(ctx, `"${headlineText}"`, photoW, 3);
  lines.forEach((line, idx) => {
    ctx.fillText(line, padSide, textY + idx * 42);
  });

  // Footer signature row
  const metaY = cardH - 64;
  ctx.fillStyle = '#635b51';
  ctx.font = '500 22px "Plus Jakarta Sans", -apple-system, sans-serif';
  const author = options.senderName.trim() || 'Anonim';
  ctx.fillText(`— ${author}  ·  ${options.dateText}`, padSide, metaY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#8b2635';
  ctx.font = '600 20px Georgia, serif';
  ctx.fillText('Secarik', cardW - padSide, metaY);

  const safeName = author.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  triggerDownload(canvas.toDataURL('image/png'), `secarik-polaroid-${safeName}.png`);
}
