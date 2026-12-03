import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Image as ImageIcon, MoveHorizontal, Upload } from 'lucide-react';
import {
  FORMAT_META,
  formatBytes,
  formatDeltaPercent,
  triggerBlobDownload,
} from '../lib/imageProcessor';
import type { QueueImageItem } from '../types/resizer';

interface ComparePreviewViewProps {
  items: QueueImageItem[];
  selectedImageId: string | null;
  onSelectImage: (id: string) => void;
  onTriggerUpload: () => void;
  onLoadSamples: () => void;
}

type ZoomLevel = 'fit' | '100' | '200';
type BackdropStyle = 'checker' | 'light' | 'dark';

export function ComparePreviewView({
  items,
  selectedImageId,
  onSelectImage,
  onTriggerUpload,
  onLoadSamples,
}: ComparePreviewViewProps) {
  const [splitPercent, setSplitPercent] = useState(50);
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [zoom, setZoom] = useState<ZoomLevel>('fit');
  const [backdrop, setBackdrop] = useState<BackdropStyle>('checker');
  const [isDragging, setIsDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);

  const activeItem =
    items.find((item) => item.id === selectedImageId) ?? items[0] ?? null;

  useEffect(() => {
    if (activeItem && selectedVariantIndex >= activeItem.variants.length) {
      setSelectedVariantIndex(0);
    }
  }, [activeItem, selectedVariantIndex]);

  const activeVariant = activeItem?.variants[selectedVariantIndex] ?? activeItem?.variants[0] ?? null;

  const updateSplitFromClientX = useCallback((clientX: number) => {
    const el = stageRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setSplitPercent(Math.max(2, Math.min(98, pct)));
  }, []);

  useEffect(() => {
    if (!isDragging) return;
    const handlePointerMove = (e: PointerEvent) => {
      updateSplitFromClientX(e.clientX);
    };
    const handlePointerUp = () => {
      setIsDragging(false);
    };
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isDragging, updateSplitFromClientX]);

  if (!activeItem) {
    return (
      <div className="p-6 lg:p-8 max-w-4xl mx-auto">
        <div className="rounded-lg border border-slate-200 bg-white px-8 py-16 text-center">
          <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center mb-4">
            <ImageIcon className="w-5 h-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-lg font-semibold text-slate-900">
            No image selected for comparison
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
            Add images to the batch queue to inspect compression quality and resizing fidelity side
            by side.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Select Local Images</span>
            </button>
            <button
              type="button"
              onClick={onLoadSamples}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <span>Load Sample Photos</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const delta = activeVariant
    ? formatDeltaPercent(activeItem.originalSizeBytes, activeVariant.sizeBytes)
    : null;

  const backdropClass =
    backdrop === 'checker'
      ? 'checkerboard-bg'
      : backdrop === 'dark'
        ? 'bg-slate-950'
        : 'bg-slate-100';

  const zoomMultiplier = zoom === '200' ? 2 : 1;
  const stageBoxStyle =
    zoom === 'fit'
      ? {
          width: '100%',
          height: '100%',
        }
      : {
          width: `${activeItem.originalWidth * zoomMultiplier}px`,
          height: `${activeItem.originalHeight * zoomMultiplier}px`,
        };

  return (
    <div className="p-5 lg:p-6 space-y-4 max-w-[1200px]">
      {/* Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-lg px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="compare-image-select" className="text-xs font-medium text-slate-500">
              Asset
            </label>
            <select
              id="compare-image-select"
              value={activeItem.id}
              onChange={(e) => onSelectImage(e.target.value)}
              className="h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none max-w-[200px]"
            >
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.baseName}
                </option>
              ))}
            </select>
          </div>

          {activeItem.variants.length > 1 && (
            <div className="flex items-center gap-2">
              <label htmlFor="compare-variant-select" className="text-xs font-medium text-slate-500">
                Resolution
              </label>
              <select
                id="compare-variant-select"
                value={selectedVariantIndex}
                onChange={(e) => setSelectedVariantIndex(Number(e.target.value))}
                className="h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {activeItem.variants.map((variant, index) => (
                  <option key={variant.targetId} value={index}>
                    {variant.targetLabel} ({variant.width}×{variant.height}{' '}
                    {FORMAT_META[variant.format].label})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Zoom segmented control */}
          <div className="flex items-center p-0.5 bg-slate-100 rounded-md">
            {(['fit', '100', '200'] as ZoomLevel[]).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setZoom(level)}
                className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded transition-colors ${
                  zoom === level
                    ? 'bg-white text-slate-900 shadow-xs font-medium'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {level === 'fit' ? 'Fit' : `${level}%`}
              </button>
            ))}
          </div>

          {/* Backdrop matte selector */}
          <div className="flex items-center p-0.5 bg-slate-100 rounded-md">
            {(['checker', 'light', 'dark'] as BackdropStyle[]).map((bg) => (
              <button
                key={bg}
                type="button"
                onClick={() => setBackdrop(bg)}
                className={`px-2.5 py-1 text-xs font-medium capitalize rounded transition-colors ${
                  backdrop === bg
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {bg}
              </button>
            ))}
          </div>

          {activeVariant && (
            <button
              type="button"
              onClick={() => triggerBlobDownload(activeVariant.blob, activeVariant.filename)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Save Variant</span>
            </button>
          )}
        </div>
      </div>

      {/* Numeric Diff Bar */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        <div className="px-4 py-3 flex items-center justify-between gap-4">
          <span className="text-xs font-semibold text-slate-700">Original Source</span>
          <div className="font-mono text-xs tabular-nums text-slate-600 flex items-center gap-2">
            <span>
              {activeItem.originalWidth} × {activeItem.originalHeight}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeItem.originalFormat}</span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-slate-900">
              {formatBytes(activeItem.originalSizeBytes)}
            </span>
          </div>
        </div>

        <div className="px-4 py-3 flex items-center justify-between gap-4">
          <span className="text-xs font-semibold text-blue-700">Processed Output</span>
          {activeVariant ? (
            <div className="font-mono text-xs tabular-nums text-slate-600 flex items-center gap-2">
              <span>
                {activeVariant.width} × {activeVariant.height}
              </span>
              <span aria-hidden="true">·</span>
              <span>{FORMAT_META[activeVariant.format].label}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-slate-900">
                {formatBytes(activeVariant.sizeBytes)}
              </span>
              {delta && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-semibold ${
                      delta.isSmaller ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {delta.label}
                  </span>
                </>
              )}
            </div>
          ) : (
            <span className="text-xs text-slate-400">Encoding preview...</span>
          )}
        </div>
      </div>

      {/* Split Curtain Viewport */}
      <div
        className={`relative border border-slate-200 rounded-lg overflow-auto ${backdropClass}`}
        style={{ height: 'clamp(360px, 56vh, 580px)' }}
      >
        <div
          ref={stageRef}
          onPointerDown={(e) => {
            setIsDragging(true);
            updateSplitFromClientX(e.clientX);
          }}
          style={stageBoxStyle}
          className="relative mx-auto flex items-center justify-center select-none cursor-ew-resize"
        >
          {/* Base Layer: Processed Output (Right Side Visible) */}
          {activeVariant ? (
            <img
              src={activeVariant.previewUrl}
              alt={`Processed ${activeItem.name}`}
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-contain pointer-events-none"
            />
          ) : (
            <img
              src={activeItem.originalUrl}
              alt={activeItem.name}
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-contain pointer-events-none opacity-60"
            />
          )}

          {/* Clipped Top Layer: Original Source (Left Side Visible) */}
          <div
            className="absolute inset-0 flex items-center justify-center overflow-hidden pointer-events-none"
            style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
          >
            <img
              src={activeItem.originalUrl}
              alt={`Original ${activeItem.name}`}
              referrerPolicy="no-referrer"
              draggable={false}
              className="w-full h-full object-contain pointer-events-none"
            />
          </div>

          {/* Corner Contrast Labels */}
          <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-slate-950/75 text-white text-[11px] font-medium pointer-events-none">
            Original · {formatBytes(activeItem.originalSizeBytes)}
          </div>
          {activeVariant && (
            <div className="absolute top-3 right-3 px-2.5 py-1 rounded bg-slate-950/75 text-white text-[11px] font-medium pointer-events-none">
              {FORMAT_META[activeVariant.format].label} · {formatBytes(activeVariant.sizeBytes)}
            </div>
          )}

          {/* Vertical Split Handle */}
          <div
            role="slider"
            tabIndex={0}
            aria-label="Comparison split position"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(splitPercent)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft') setSplitPercent((p) => Math.max(2, p - 4));
              if (e.key === 'ArrowRight') setSplitPercent((p) => Math.min(98, p + 4));
            }}
            style={{ left: `${splitPercent}%` }}
            className="absolute inset-y-0 -translate-x-1/2 w-0.5 bg-white shadow-[0_0_0_1px_rgba(15,23,42,0.45)] focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white border border-slate-300 shadow-md flex items-center justify-center text-slate-700">
              <MoveHorizontal className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      {/* Filmstrip Queue Switcher */}
      {items.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {items.map((item) => {
            const isCurrent = item.id === activeItem.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectImage(item.id)}
                className={`flex items-center gap-2.5 p-1.5 pr-3 rounded-md border transition-colors shrink-0 ${
                  isCurrent
                    ? 'border-blue-600 bg-blue-50/40'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <img
                  src={item.originalUrl}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded object-cover bg-slate-100 shrink-0"
                />
                <div className="text-left min-w-0">
                  <div className="text-xs font-medium text-slate-900 truncate max-w-[140px]">
                    {item.baseName}
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-500">
                    {item.originalWidth}×{item.originalHeight}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
