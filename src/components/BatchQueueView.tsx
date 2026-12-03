import { useState, type DragEvent } from 'react';
import {
  CheckSquare,
  Download,
  Eye,
  Image as ImageIcon,
  Plus,
  Search,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import { FORMAT_META, formatBytes, formatDeltaPercent } from '../lib/imageProcessor';
import type { QueueImageItem, ResolutionTarget } from '../types/resizer';

interface BatchQueueViewProps {
  items: QueueImageItem[];
  activeTargets: ResolutionTarget[];
  isProcessing: boolean;
  isLoadingSamples: boolean;
  onAddFiles: (files: FileList | File[]) => void;
  onTriggerUpload: () => void;
  onLoadSamples: () => void;
  onToggleSelect: (id: string) => void;
  onToggleSelectAll: () => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onInspectItem: (id: string) => void;
  onDownloadItem: (item: QueueImageItem) => void;
  onRenameBase: (id: string, newBaseName: string) => void;
}

type StatusFilter = 'all' | 'ready' | 'processing';

export function BatchQueueView({
  items,
  activeTargets,
  isProcessing,
  isLoadingSamples,
  onAddFiles,
  onTriggerUpload,
  onLoadSamples,
  onToggleSelect,
  onToggleSelectAll,
  onRemoveItem,
  onClearAll,
  onInspectItem,
  onDownloadItem,
  onRenameBase,
}: BatchQueueViewProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [editingId, setEditingId] = useState<string | null>(null);

  const selectedItems = items.filter((i) => i.selected);
  const allSelected = items.length > 0 && selectedItems.length === items.length;

  const totalOriginalBytes = selectedItems.reduce((acc, i) => acc + i.originalSizeBytes, 0);
  const totalOutputFiles = selectedItems.reduce((acc, i) => acc + i.variants.length, 0);
  const totalOutputBytes = selectedItems.reduce(
    (acc, i) => acc + i.variants.reduce((vAcc, v) => vAcc + v.sizeBytes, 0),
    0
  );

  // Compare average single-variant output or total single-target reduction accurately
  const primaryVariantBytes = selectedItems.reduce(
    (acc, i) => acc + (i.variants[0]?.sizeBytes ?? 0),
    0
  );
  const netDelta =
    activeTargets.length === 1
      ? formatDeltaPercent(totalOriginalBytes, totalOutputBytes)
      : formatDeltaPercent(totalOriginalBytes, primaryVariantBytes);

  const filteredItems = items.filter((item) => {
    const matchesSearch =
      searchQuery.trim() === '' ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.baseName.toLowerCase().includes(searchQuery.toLowerCase());
    if (!matchesSearch) return false;
    if (statusFilter === 'ready') return item.status === 'ready';
    if (statusFilter === 'processing')
      return item.status === 'processing' || item.status === 'pending';
    return true;
  });

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onAddFiles(e.dataTransfer.files);
    }
  };

  if (items.length === 0) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="p-6 lg:p-8 max-w-5xl mx-auto"
      >
        <div
          className={`rounded-lg border-2 border-dashed bg-white px-8 py-16 text-center transition-colors ${
            isDragOver ? 'border-blue-600 bg-blue-50/40' : 'border-slate-300'
          }`}
        >
          <div className="mx-auto w-12 h-12 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mb-4">
            <Upload className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-semibold text-slate-900 text-balance">
            Drop images to resize and convert in batch
          </h1>
          <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
            Process PNG, JPEG, WebP, GIF, or SVG files locally in your browser across multiple
            output resolutions and formats with zero server uploads.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onTriggerUpload}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Select Local Images</span>
            </button>
            <button
              type="button"
              onClick={onLoadSamples}
              disabled={isLoadingSamples}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-slate-300 bg-white text-slate-800 text-sm font-medium hover:bg-slate-50 transition-colors whitespace-nowrap disabled:opacity-60"
            >
              <ImageIcon className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>{isLoadingSamples ? 'Loading Samples...' : 'Load 3 Sample Photos'}</span>
            </button>
          </div>
          <p className="mt-6 text-xs text-slate-500">
            Supports WebP · JPEG · PNG · AVIF · Multi-resolution ZIP packaging
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className="p-5 lg:p-6 space-y-5 max-w-[1200px]"
    >
      {/* Summary Metrics Strip — clean hairline grid, zero nested cards */}
      <div className="bg-white border border-slate-200 rounded-lg grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="px-4 py-3.5">
          <div className="text-xs text-slate-500">Queued Assets</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
            {selectedItems.length}
            <span className="text-xs font-normal text-slate-500 ml-1.5">
              of {items.length} selected
            </span>
          </div>
        </div>

        <div className="px-4 py-3.5">
          <div className="text-xs text-slate-500">Planned Exports</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
            {totalOutputFiles}
            <span className="text-xs font-normal text-slate-500 ml-1.5">
              {activeTargets.length === 1 ? '1 target' : `${activeTargets.length} resolutions`}
            </span>
          </div>
        </div>

        <div className="px-4 py-3.5">
          <div className="text-xs text-slate-500">Original Payload</div>
          <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-slate-900">
            {formatBytes(totalOriginalBytes)}
          </div>
        </div>

        <div className="px-4 py-3.5">
          <div className="text-xs text-slate-500">
            {activeTargets.length > 1 ? 'Total Multi-Variant Size' : 'Optimized Payload'}
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono text-lg font-semibold tabular-nums text-slate-900">
            <span>{isProcessing ? 'Calculating...' : formatBytes(totalOutputBytes)}</span>
            {!isProcessing && totalOutputBytes > 0 && activeTargets.length === 1 && (
              <span
                className={`text-xs font-medium ${
                  netDelta.isSmaller ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {netDelta.label}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Drop Strip + Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter files by name..."
              aria-label="Filter files by name"
              className="w-full h-9 pl-9 pr-3 rounded-md border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center p-1 bg-slate-100 rounded-md shrink-0">
            {(['all', 'ready', 'processing'] as StatusFilter[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors capitalize whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Files</span>
          </button>
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-red-700 hover:border-red-200 transition-colors whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Clear Queue</span>
          </button>
        </div>
      </div>

      {/* Drag-over highlight banner */}
      {isDragOver && (
        <div className="rounded-lg border-2 border-dashed border-blue-600 bg-blue-50/70 px-4 py-3 text-center text-sm font-medium text-blue-800">
          Release to add dropped image files into the batch queue
        </div>
      )}

      {/* High-Density Queue Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th className="py-2.5 pl-4 pr-2 w-10">
                  <button
                    type="button"
                    onClick={onToggleSelectAll}
                    aria-label={allSelected ? 'Deselect all images' : 'Select all images'}
                    className="inline-flex items-center justify-center text-slate-500 hover:text-slate-900"
                  >
                    {allSelected ? (
                      <CheckSquare className="w-4 h-4 text-blue-600" aria-hidden="true" />
                    ) : (
                      <Square className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </th>
                <th className="py-2.5 px-3">Source Asset</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Original</th>
                <th className="py-2.5 px-3 whitespace-nowrap">Target Plan</th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">Output Size</th>
                <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredItems.map((item) => {
                const variantCount = item.variants.length;
                const firstVariant = item.variants[0];
                const itemOutputBytes = item.variants.reduce((acc, v) => acc + v.sizeBytes, 0);
                const delta =
                  variantCount === 1 && firstVariant
                    ? formatDeltaPercent(item.originalSizeBytes, firstVariant.sizeBytes)
                    : null;

                return (
                  <tr
                    key={item.id}
                    className={`transition-colors hover:bg-slate-50/80 ${
                      item.selected ? '' : 'opacity-55'
                    }`}
                  >
                    <td className="py-3 pl-4 pr-2 align-middle">
                      <button
                        type="button"
                        onClick={() => onToggleSelect(item.id)}
                        aria-label={`Select ${item.name}`}
                        className="inline-flex items-center justify-center text-slate-500 hover:text-slate-900"
                      >
                        {item.selected ? (
                          <CheckSquare className="w-4 h-4 text-blue-600" aria-hidden="true" />
                        ) : (
                          <Square className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </td>

                    <td className="py-3 px-3 align-middle">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <button
                          type="button"
                          onClick={() => onInspectItem(item.id)}
                          className="w-11 h-11 rounded border border-slate-200 overflow-hidden bg-slate-100 shrink-0 flex items-center justify-center hover:border-blue-400 transition-colors"
                          title="Inspect before and after preview"
                        >
                          <img
                            src={item.originalUrl}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>

                        <div className="min-w-0">
                          {editingId === item.id ? (
                            <input
                              type="text"
                              value={item.baseName}
                              autoFocus
                              onChange={(e) => onRenameBase(item.id, e.target.value)}
                              onBlur={() => setEditingId(null)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === 'Escape') {
                                  setEditingId(null);
                                }
                              }}
                              className="h-7 px-2 rounded border border-blue-500 bg-white text-xs font-medium text-slate-900 focus:outline-none w-48"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => setEditingId(item.id)}
                              title="Click to rename output stem"
                              className="block text-left text-sm font-medium text-slate-900 hover:text-blue-700 truncate max-w-[240px]"
                            >
                              {item.baseName}
                            </button>
                          )}
                          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                            <span>{item.originalFormat}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {item.status === 'ready' && 'Ready'}
                              {item.status === 'processing' && 'Encoding...'}
                              {item.status === 'pending' && 'Queued'}
                              {item.status === 'error' && (item.errorMessage || 'Error')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 align-middle text-right whitespace-nowrap">
                      <div className="font-mono text-xs tabular-nums text-slate-900">
                        {item.originalWidth} × {item.originalHeight}
                      </div>
                      <div className="font-mono text-xs tabular-nums text-slate-500 mt-0.5">
                        {formatBytes(item.originalSizeBytes)}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-middle">
                      {item.status === 'ready' && variantCount > 0 ? (
                        variantCount === 1 && firstVariant ? (
                          <div className="whitespace-nowrap">
                            <div className="font-mono text-xs tabular-nums text-slate-900">
                              {firstVariant.width} × {firstVariant.height}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5">
                              {FORMAT_META[firstVariant.format].label}
                              {firstVariant.fallbackUsed ? ' (fallback)' : ''}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="text-xs font-medium text-slate-900 whitespace-nowrap">
                              {variantCount} resolutions ready
                            </div>
                            <div className="font-mono text-[11px] tabular-nums text-slate-500 mt-0.5 truncate max-w-[220px]">
                              {item.variants
                                .map((v) => `${v.width}×${v.height} ${FORMAT_META[v.format].label}`)
                                .join(' · ')}
                            </div>
                          </div>
                        )
                      ) : (
                        <div className="h-4 w-28 rounded bg-slate-100 animate-pulse" />
                      )}
                    </td>

                    <td className="py-3 px-3 align-middle text-right whitespace-nowrap">
                      {item.status === 'ready' && variantCount > 0 ? (
                        <div>
                          <div className="font-mono text-xs font-medium tabular-nums text-slate-900">
                            {formatBytes(itemOutputBytes)}
                          </div>
                          {delta ? (
                            <div
                              className={`font-mono text-xs tabular-nums mt-0.5 ${
                                delta.isSmaller ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {delta.label} vs source
                            </div>
                          ) : (
                            <div className="font-mono text-xs tabular-nums text-slate-500 mt-0.5">
                              {variantCount} files total
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="ml-auto h-4 w-16 rounded bg-slate-100 animate-pulse" />
                      )}
                    </td>

                    <td className="py-3 pl-3 pr-4 align-middle text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onInspectItem(item.id)}
                          disabled={item.status !== 'ready'}
                          title="Compare before & after"
                          className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="hidden xl:inline">Compare</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadItem(item)}
                          disabled={item.status !== 'ready' || item.variants.length === 0}
                          title={
                            item.variants.length > 1
                              ? 'Download all variants for this image (.zip)'
                              : 'Download optimized file'
                          }
                          className="h-8 px-2.5 inline-flex items-center gap-1 rounded-md text-xs font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-40 transition-colors"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="hidden xl:inline">Save</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-red-700 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {filteredItems.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                    No queued images match “{searchQuery}”.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Subtle footer tip row */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 pt-1">
        <span>
          Click any filename to rename its export stem, or drag more files directly onto the queue.
        </span>
        <span>100% local browser processing</span>
      </div>
    </div>
  );
}
