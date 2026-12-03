import JSZip from 'jszip';
import type {
  ExportPreferences,
  FormatSupportMap,
  OutputFormat,
  ProcessedVariant,
  QueueImageItem,
  ResolutionTarget,
} from '../types/resizer';

export const FORMAT_META: Record<
  OutputFormat,
  { label: string; mime: string; ext: string; supportsQuality: boolean; supportsAlpha: boolean }
> = {
  webp: {
    label: 'WebP',
    mime: 'image/webp',
    ext: 'webp',
    supportsQuality: true,
    supportsAlpha: true,
  },
  jpeg: {
    label: 'JPEG',
    mime: 'image/jpeg',
    ext: 'jpg',
    supportsQuality: true,
    supportsAlpha: false,
  },
  png: {
    label: 'PNG',
    mime: 'image/png',
    ext: 'png',
    supportsQuality: false,
    supportsAlpha: true,
  },
  avif: {
    label: 'AVIF',
    mime: 'image/avif',
    ext: 'avif',
    supportsQuality: true,
    supportsAlpha: true,
  },
};

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDeltaPercent(originalBytes: number, processedBytes: number): {
  label: string;
  isSmaller: boolean;
  percent: number;
} {
  if (originalBytes <= 0) {
    return { label: '0%', isSmaller: true, percent: 0 };
  }
  const diff = processedBytes - originalBytes;
  const pct = (diff / originalBytes) * 100;
  const absPct = Math.abs(pct);
  const rounded = absPct >= 10 ? absPct.toFixed(0) : absPct.toFixed(1);
  if (diff <= 0) {
    return { label: `-${rounded}%`, isSmaller: true, percent: pct };
  }
  return { label: `+${rounded}%`, isSmaller: false, percent: pct };
}

export function stripExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0) return filename;
  return filename.slice(0, lastDot);
}

export function getExtensionLabel(file: File): string {
  if (file.type) {
    const sub = file.type.split('/')[1]?.toUpperCase();
    if (sub === 'JPEG') return 'JPG';
    if (sub === 'SVG+XML') return 'SVG';
    if (sub) return sub;
  }
  const parts = file.name.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : 'IMG';
}

export function buildOutputFilename(
  baseName: string,
  target: ResolutionTarget,
  outWidth: number,
  outHeight: number,
  format: OutputFormat,
  preferences: ExportPreferences
): string {
  const ext = FORMAT_META[format].ext;
  const cleanBase = baseName.trim() || 'image';
  const cleanSuffix = target.suffix.trim();

  if (preferences.namingPattern === 'dimensions') {
    return `${cleanBase}_${outWidth}x${outHeight}.${ext}`;
  }
  if (preferences.namingPattern === 'prefix') {
    const prefix = cleanSuffix.replace(/^-+/, '') || `${outWidth}w`;
    return `${prefix}-${cleanBase}.${ext}`;
  }
  return `${cleanBase}${cleanSuffix}.${ext}`;
}

async function testCanvasFormatSupport(mime: string): Promise<boolean> {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 2;
    canvas.height = 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 0, 2, 2);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mime, 0.8)
    );
    return Boolean(blob && blob.type === mime);
  } catch {
    return false;
  }
}

export async function detectBrowserFormatSupport(): Promise<FormatSupportMap> {
  const [webp, avif] = await Promise.all([
    testCanvasFormatSupport('image/webp'),
    testCanvasFormatSupport('image/avif'),
  ]);
  return {
    webp,
    jpeg: true,
    png: true,
    avif,
  };
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Unable to decode image file.'));
    img.src = src;
  });
}

export async function readImageFileMetadata(
  file: File,
  isSample = false
): Promise<QueueImageItem> {
  const originalUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(originalUrl);
    return {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      name: file.name,
      baseName: stripExtension(file.name),
      originalFormat: getExtensionLabel(file),
      originalWidth: img.naturalWidth || img.width,
      originalHeight: img.naturalHeight || img.height,
      originalSizeBytes: file.size,
      originalUrl,
      selected: true,
      status: 'pending',
      variants: [],
      isSample,
    };
  } catch (err) {
    URL.revokeObjectURL(originalUrl);
    throw err;
  }
}

export interface TargetGeometry {
  canvasWidth: number;
  canvasHeight: number;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
}

export function computeTargetGeometry(
  srcWidth: number,
  srcHeight: number,
  target: ResolutionTarget
): TargetGeometry {
  const safeSrcW = Math.max(1, srcWidth);
  const safeSrcH = Math.max(1, srcHeight);
  const srcRatio = safeSrcW / safeSrcH;

  if (target.unitMode === 'scale') {
    const rawScale = Math.max(1, Math.min(400, target.scalePercent)) / 100;
    const effectiveScale = target.preventUpscale ? Math.min(1, rawScale) : rawScale;
    const w = Math.max(1, Math.round(safeSrcW * effectiveScale));
    const h = Math.max(1, Math.round(safeSrcH * effectiveScale));
    return {
      canvasWidth: w,
      canvasHeight: h,
      sx: 0,
      sy: 0,
      sw: safeSrcW,
      sh: safeSrcH,
      dx: 0,
      dy: 0,
      dw: w,
      dh: h,
    };
  }

  let reqW = Math.max(1, Math.round(target.width || safeSrcW));
  let reqH = Math.max(1, Math.round(target.height || safeSrcH));

  if (target.fitMode === 'inside') {
    let scale = Math.min(reqW / safeSrcW, reqH / safeSrcH);
    if (target.lockAspectRatio && target.width > 0 && target.height <= 0) {
      scale = reqW / safeSrcW;
    }
    if (target.preventUpscale) {
      scale = Math.min(1, scale);
    }
    const w = Math.max(1, Math.round(safeSrcW * scale));
    const h = Math.max(1, Math.round(safeSrcH * scale));
    return {
      canvasWidth: w,
      canvasHeight: h,
      sx: 0,
      sy: 0,
      sw: safeSrcW,
      sh: safeSrcH,
      dx: 0,
      dy: 0,
      dw: w,
      dh: h,
    };
  }

  if (target.preventUpscale) {
    const maxScale = Math.min(1, safeSrcW / reqW, safeSrcH / reqH);
    if (reqW > safeSrcW || reqH > safeSrcH) {
      reqW = Math.max(1, Math.round(reqW * maxScale));
      reqH = Math.max(1, Math.round(reqH * maxScale));
    }
  }

  if (target.fitMode === 'stretch') {
    return {
      canvasWidth: reqW,
      canvasHeight: reqH,
      sx: 0,
      sy: 0,
      sw: safeSrcW,
      sh: safeSrcH,
      dx: 0,
      dy: 0,
      dw: reqW,
      dh: reqH,
    };
  }

  const targetRatio = reqW / reqH;

  if (target.fitMode === 'cover') {
    let sw = safeSrcW;
    let sh = safeSrcH;
    let sx = 0;
    let sy = 0;

    if (srcRatio > targetRatio) {
      sw = safeSrcH * targetRatio;
      sx = (safeSrcW - sw) / 2;
    } else {
      sh = safeSrcW / targetRatio;
      sy = (safeSrcH - sh) / 2;
    }

    return {
      canvasWidth: reqW,
      canvasHeight: reqH,
      sx,
      sy,
      sw,
      sh,
      dx: 0,
      dy: 0,
      dw: reqW,
      dh: reqH,
    };
  }

  // contain (fit inside canvas with letterbox matte)
  const scale = Math.min(reqW / safeSrcW, reqH / safeSrcH);
  const dw = Math.max(1, Math.round(safeSrcW * scale));
  const dh = Math.max(1, Math.round(safeSrcH * scale));
  const dx = Math.round((reqW - dw) / 2);
  const dy = Math.round((reqH - dh) / 2);

  return {
    canvasWidth: reqW,
    canvasHeight: reqH,
    sx: 0,
    sy: 0,
    sw: safeSrcW,
    sh: safeSrcH,
    dx,
    dy,
    dw,
    dh,
  };
}

/**
 * Multi-step halving downsampler for sharper reduction when scaling below 50%.
 */
function renderResizedRegion(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dw: number,
  dh: number
): HTMLCanvasElement {
  let curW = Math.max(1, Math.round(sw));
  let curH = Math.max(1, Math.round(sh));

  let sourceCanvas = document.createElement('canvas');
  sourceCanvas.width = curW;
  sourceCanvas.height = curH;
  const srcCtx = sourceCanvas.getContext('2d');
  if (srcCtx) {
    srcCtx.imageSmoothingEnabled = true;
    srcCtx.imageSmoothingQuality = 'high';
    srcCtx.drawImage(img, sx, sy, sw, sh, 0, 0, curW, curH);
  }

  while (curW * 0.5 > dw && curH * 0.5 > dh) {
    const nextW = Math.max(dw, Math.round(curW * 0.5));
    const nextH = Math.max(dh, Math.round(curH * 0.5));
    const stepCanvas = document.createElement('canvas');
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const stepCtx = stepCanvas.getContext('2d');
    if (stepCtx) {
      stepCtx.imageSmoothingEnabled = true;
      stepCtx.imageSmoothingQuality = 'high';
      stepCtx.drawImage(sourceCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
    }
    sourceCanvas = stepCanvas;
    curW = nextW;
    curH = nextH;
  }

  const finalRegion = document.createElement('canvas');
  finalRegion.width = dw;
  finalRegion.height = dh;
  const finalCtx = finalRegion.getContext('2d');
  if (finalCtx) {
    finalCtx.imageSmoothingEnabled = true;
    finalCtx.imageSmoothingQuality = 'high';
    finalCtx.drawImage(sourceCanvas, 0, 0, curW, curH, 0, 0, dw, dh);
  }
  return finalRegion;
}

export async function processImageForTarget(
  item: QueueImageItem,
  target: ResolutionTarget,
  preferences: ExportPreferences,
  formatSupport: FormatSupportMap,
  decodedImg?: HTMLImageElement
): Promise<ProcessedVariant> {
  const start = performance.now();
  const img = decodedImg ?? (await loadImageElement(item.originalUrl));
  const geom = computeTargetGeometry(item.originalWidth, item.originalHeight, target);

  const canvas = document.createElement('canvas');
  canvas.width = geom.canvasWidth;
  canvas.height = geom.canvasHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }

  const targetMeta = FORMAT_META[target.format];
  const needsBackgroundFill = !targetMeta.supportsAlpha || target.fitMode === 'contain';
  if (needsBackgroundFill) {
    ctx.fillStyle = target.backgroundColor || '#ffffff';
    ctx.fillRect(0, 0, geom.canvasWidth, geom.canvasHeight);
  }

  const regionCanvas = renderResizedRegion(
    img,
    geom.sx,
    geom.sy,
    geom.sw,
    geom.sh,
    geom.dw,
    geom.dh
  );
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(regionCanvas, geom.dx, geom.dy, geom.dw, geom.dh);

  let effectiveFormat: OutputFormat = target.format;
  let fallbackUsed = false;
  if (effectiveFormat === 'avif' && !formatSupport.avif) {
    effectiveFormat = formatSupport.webp ? 'webp' : 'jpeg';
    fallbackUsed = true;
  } else if (effectiveFormat === 'webp' && !formatSupport.webp) {
    effectiveFormat = 'jpeg';
    fallbackUsed = true;
  }

  const meta = FORMAT_META[effectiveFormat];
  const qualityArg = meta.supportsQuality ? Math.max(0.1, Math.min(1, target.quality / 100)) : undefined;

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error(`Failed to encode ${meta.label} image.`));
      },
      meta.mime,
      qualityArg
    );
  });

  const filename = buildOutputFilename(
    item.baseName,
    target,
    geom.canvasWidth,
    geom.canvasHeight,
    effectiveFormat,
    preferences
  );

  return {
    targetId: target.id,
    targetLabel: target.label,
    filename,
    format: effectiveFormat,
    mimeType: blob.type || meta.mime,
    width: geom.canvasWidth,
    height: geom.canvasHeight,
    sizeBytes: blob.size,
    blob,
    previewUrl: URL.createObjectURL(blob),
    durationMs: Math.max(1, Math.round(performance.now() - start)),
    fallbackUsed,
  };
}

export async function processImageAllTargets(
  item: QueueImageItem,
  targets: ResolutionTarget[],
  preferences: ExportPreferences,
  formatSupport: FormatSupportMap
): Promise<ProcessedVariant[]> {
  const activeTargets = targets.filter((t) => t.enabled);
  if (activeTargets.length === 0) return [];
  const img = await loadImageElement(item.originalUrl);
  const variants: ProcessedVariant[] = [];
  for (const target of activeTargets) {
    const variant = await processImageForTarget(item, target, preferences, formatSupport, img);
    variants.push(variant);
  }
  return variants;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportBatchAsZip(
  items: QueueImageItem[],
  preferences: ExportPreferences
): Promise<{ blob: Blob; fileCount: number }> {
  const zip = new JSZip();
  const usedPaths = new Set<string>();
  let fileCount = 0;

  const sanitizeFolder = (name: string) =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'output';

  for (const item of items) {
    if (!item.selected || item.status !== 'ready') continue;
    for (const variant of item.variants) {
      let filePath = variant.filename;
      if (preferences.zipStructure === 'by-target') {
        filePath = `${sanitizeFolder(variant.targetLabel)}/${variant.filename}`;
      } else if (preferences.zipStructure === 'by-source') {
        filePath = `${sanitizeFolder(item.baseName)}/${variant.filename}`;
      }

      if (usedPaths.has(filePath)) {
        const dotIdx = filePath.lastIndexOf('.');
        const stem = dotIdx > 0 ? filePath.slice(0, dotIdx) : filePath;
        const ext = dotIdx > 0 ? filePath.slice(dotIdx) : '';
        let counter = 2;
        while (usedPaths.has(`${stem}-${counter}${ext}`)) {
          counter += 1;
        }
        filePath = `${stem}-${counter}${ext}`;
      }

      usedPaths.add(filePath);
      zip.file(filePath, variant.blob);
      fileCount += 1;
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  return { blob, fileCount };
}

export function generateSrcsetSnippet(
  sampleBaseName: string,
  targets: ResolutionTarget[],
  preferences: ExportPreferences
): string {
  const active = targets.filter((t) => t.enabled);
  if (active.length === 0) return '<!-- Enable at least one resolution target -->';

  const byFormat = new Map<OutputFormat, ResolutionTarget[]>();
  for (const t of active) {
    const list = byFormat.get(t.format) ?? [];
    list.push(t);
    byFormat.set(t.format, list);
  }

  const lines: string[] = ['<picture>'];
  const priorityOrder: OutputFormat[] = ['avif', 'webp', 'jpeg', 'png'];

  for (const fmt of priorityOrder) {
    const group = byFormat.get(fmt);
    if (!group || group.length === 0) continue;
    const sorted = [...group].sort((a, b) => a.width - b.width);
    const srcsetEntries = sorted.map((t) => {
      const fname = buildOutputFilename(sampleBaseName, t, t.width, t.height, t.format, preferences);
      const descriptor = t.unitMode === 'scale' ? `${(t.scalePercent / 50).toFixed(0)}x` : `${t.width}w`;
      return `/assets/${fname} ${descriptor}`;
    });
    if (fmt === 'avif' || fmt === 'webp') {
      lines.push(
        `  <source type="${FORMAT_META[fmt].mime}" srcset="${srcsetEntries.join(', ')}" sizes="(max-width: 768px) 100vw, 1200px" />`
      );
    }
  }

  const fallbackTarget = [...active].sort((a, b) => b.width - a.width)[0];
  const fallbackName = buildOutputFilename(
    sampleBaseName,
    fallbackTarget,
    fallbackTarget.width,
    fallbackTarget.height,
    fallbackTarget.format,
    preferences
  );

  lines.push(
    `  <img src="/assets/${fallbackName}" alt="${sampleBaseName.replace(/[-_]/g, ' ')}" width="${fallbackTarget.width}" height="${fallbackTarget.height}" loading="lazy" decoding="async" />`
  );
  lines.push('</picture>');
  return lines.join('\n');
}
