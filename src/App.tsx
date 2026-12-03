import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BatchQueueView } from './components/BatchQueueView';
import { ComparePreviewView } from './components/ComparePreviewView';
import { ConfigSidebar } from './components/ConfigSidebar';
import { ResolutionMatrixView } from './components/ResolutionMatrixView';
import { TopBar } from './components/TopBar';
import {
  DEFAULT_SINGLE_TARGET,
  instantiatePresetTargets,
  PRESET_PACKS,
  SAMPLE_ASSETS,
} from './data/presets';
import {
  detectBrowserFormatSupport,
  exportBatchAsZip,
  processImageAllTargets,
  readImageFileMetadata,
  triggerBlobDownload,
} from './lib/imageProcessor';
import type {
  ExportPreferences,
  FormatSupportMap,
  PresetPack,
  QueueImageItem,
  ResolutionTarget,
  WorkspaceTab,
} from './types/resizer';

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('queue');
  const [workflowMode, setWorkflowMode] = useState<'single' | 'multi'>('multi');
  const [singleTarget, setSingleTarget] = useState<ResolutionTarget>(DEFAULT_SINGLE_TARGET);
  const [multiTargets, setMultiTargets] = useState<ResolutionTarget[]>(() =>
    instantiatePresetTargets(PRESET_PACKS[0])
  );
  const [activePresetId, setActivePresetId] = useState<string | null>(PRESET_PACKS[0].id);
  const [preferences, setPreferences] = useState<ExportPreferences>({
    namingPattern: 'suffix',
    zipStructure: 'flat',
    stripMetadata: true,
  });

  const [formatSupport, setFormatSupport] = useState<FormatSupportMap>({
    webp: true,
    jpeg: true,
    png: true,
    avif: false,
  });

  const [items, setItems] = useState<QueueImageItem[]>([]);
  const [compareImageId, setCompareImageId] = useState<string | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isLoadingSamples, setIsLoadingSamples] = useState(false);
  const [notice, setNotice] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const itemsRef = useRef<QueueImageItem[]>([]);
  const jobIdRef = useRef(0);
  const initialSamplesLoadedRef = useRef(false);

  itemsRef.current = items;

  const activeTargets = useMemo(() => {
    if (workflowMode === 'single') {
      return [{ ...singleTarget, enabled: true }];
    }
    return multiTargets.filter((t) => t.enabled);
  }, [workflowMode, singleTarget, multiTargets]);

  const showNotice = useCallback((type: 'info' | 'error', text: string) => {
    setNotice({ type, text });
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // Detect browser canvas encoding support on mount
  useEffect(() => {
    let active = true;
    detectBrowserFormatSupport().then((support) => {
      if (active) setFormatSupport(support);
    });
    return () => {
      active = false;
    };
  }, []);

  // Revoke all object URLs on unmount
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.originalUrl);
        for (const variant of item.variants) {
          URL.revokeObjectURL(variant.previewUrl);
        }
      }
    };
  }, []);

  const handleLoadSamples = useCallback(async () => {
    setIsLoadingSamples(true);
    try {
      const loaded: QueueImageItem[] = [];
      for (const sample of SAMPLE_ASSETS) {
        const res = await fetch(sample.url);
        if (!res.ok) continue;
        const blob = await res.blob();
        const file = new File([blob], sample.filename, {
          type: blob.type || 'image/jpeg',
        });
        const meta = await readImageFileMetadata(file, true);
        loaded.push(meta);
      }
      if (loaded.length > 0) {
        setItems((prev) => [...prev, ...loaded]);
        setCompareImageId((prev) => prev ?? loaded[0].id);
      }
    } catch {
      showNotice('error', 'Could not load sample images.');
    } finally {
      setIsLoadingSamples(false);
    }
  }, [showNotice]);

  // Pre-load sample assets once on initial launch so the workspace is immediately interactive
  useEffect(() => {
    if (initialSamplesLoadedRef.current) return;
    initialSamplesLoadedRef.current = true;
    handleLoadSamples();
  }, [handleLoadSamples]);

  // Process all queued items whenever target config, naming preferences, or item list changes
  const itemFingerprint = useMemo(
    () => items.map((i) => `${i.id}:${i.baseName}`).join('|'),
    [items]
  );
  const configFingerprint = useMemo(
    () => JSON.stringify({ activeTargets, preferences, formatSupport }),
    [activeTargets, preferences, formatSupport]
  );

  useEffect(() => {
    const currentItems = itemsRef.current;
    if (currentItems.length === 0) {
      setIsProcessing(false);
      return;
    }

    const runId = ++jobIdRef.current;

    const timer = window.setTimeout(async () => {
      if (runId !== jobIdRef.current) return;
      setIsProcessing(true);

      setItems((prev) =>
        prev.map((item) => ({
          ...item,
          status: activeTargets.length > 0 ? 'processing' : 'ready',
          errorMessage: undefined,
        }))
      );

      for (const snapshot of itemsRef.current) {
        if (runId !== jobIdRef.current) return;
        try {
          const nextVariants = await processImageAllTargets(
            snapshot,
            activeTargets,
            preferences,
            formatSupport
          );

          if (runId !== jobIdRef.current) {
            nextVariants.forEach((v) => URL.revokeObjectURL(v.previewUrl));
            return;
          }

          setItems((prev) =>
            prev.map((item) => {
              if (item.id !== snapshot.id) return item;
              item.variants.forEach((v) => URL.revokeObjectURL(v.previewUrl));
              return {
                ...item,
                status: 'ready',
                variants: nextVariants,
              };
            })
          );
        } catch (err) {
          if (runId !== jobIdRef.current) return;
          setItems((prev) =>
            prev.map((item) =>
              item.id === snapshot.id
                ? {
                    ...item,
                    status: 'error',
                    errorMessage:
                      err instanceof Error ? err.message : 'Failed to process image.',
                  }
                : item
            )
          );
        }
      }

      if (runId === jobIdRef.current) {
        setIsProcessing(false);
      }
    }, 150);

    return () => {
      window.clearTimeout(timer);
    };
  }, [itemFingerprint, configFingerprint, activeTargets, preferences, formatSupport]);

  const handleAddFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
      if (files.length === 0) {
        showNotice('error', 'Please select valid image files (PNG, JPEG, WebP, GIF, SVG, AVIF).');
        return;
      }

      const added: QueueImageItem[] = [];
      let failedCount = 0;

      for (const file of files) {
        try {
          const item = await readImageFileMetadata(file, false);
          added.push(item);
        } catch {
          failedCount += 1;
        }
      }

      if (added.length > 0) {
        setItems((prev) => [...prev, ...added]);
        setCompareImageId((prev) => prev ?? added[0].id);
        showNotice(
          'info',
          `Added ${added.length} ${added.length === 1 ? 'image' : 'images'} to the batch queue.`
        );
      }
      if (failedCount > 0) {
        showNotice('error', `${failedCount} file(s) could not be decoded as images.`);
      }
    },
    [showNotice]
  );

  const handleTriggerUpload = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleToggleSelect = useCallback((id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, selected: !item.selected } : item))
    );
  }, []);

  const handleToggleSelectAll = useCallback(() => {
    setItems((prev) => {
      const allSelected = prev.length > 0 && prev.every((item) => item.selected);
      return prev.map((item) => ({ ...item, selected: !allSelected }));
    });
  }, []);

  const handleRemoveItem = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target) {
        URL.revokeObjectURL(target.originalUrl);
        target.variants.forEach((v) => URL.revokeObjectURL(v.previewUrl));
      }
      const next = prev.filter((i) => i.id !== id);
      setCompareImageId((curr) => (curr === id ? (next[0]?.id ?? null) : curr));
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setItems((prev) => {
      for (const item of prev) {
        URL.revokeObjectURL(item.originalUrl);
        item.variants.forEach((v) => URL.revokeObjectURL(v.previewUrl));
      }
      return [];
    });
    setCompareImageId(null);
  }, []);

  const handleRenameBase = useCallback((id: string, newBaseName: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, baseName: newBaseName } : item))
    );
  }, []);

  const handleInspectItem = useCallback((id: string) => {
    setCompareImageId(id);
    setActiveTab('compare');
  }, []);

  const handleDownloadItem = useCallback(
    async (item: QueueImageItem) => {
      if (item.variants.length === 0) return;
      if (item.variants.length === 1) {
        const v = item.variants[0];
        triggerBlobDownload(v.blob, v.filename);
        showNotice('info', `Downloaded ${v.filename}`);
        return;
      }

      try {
        const { blob, fileCount } = await exportBatchAsZip([item], preferences);
        const zipName = `${item.baseName || 'image'}-resolutions.zip`;
        triggerBlobDownload(blob, zipName);
        showNotice('info', `Exported ${fileCount} resolution variants in ${zipName}`);
      } catch {
        showNotice('error', 'Failed to package image variants into ZIP archive.');
      }
    },
    [preferences, showNotice]
  );

  const readySelectedOutputs = useMemo(
    () =>
      items
        .filter((i) => i.selected && i.status === 'ready')
        .reduce((acc, i) => acc + i.variants.length, 0),
    [items]
  );

  const handleExportAll = useCallback(async () => {
    const readyItems = items.filter(
      (i) => i.selected && i.status === 'ready' && i.variants.length > 0
    );
    if (readyItems.length === 0) return;

    if (readyItems.length === 1 && readyItems[0].variants.length === 1) {
      const onlyVariant = readyItems[0].variants[0];
      triggerBlobDownload(onlyVariant.blob, onlyVariant.filename);
      showNotice('info', `Downloaded ${onlyVariant.filename}`);
      return;
    }

    setIsExporting(true);
    try {
      const { blob, fileCount } = await exportBatchAsZip(readyItems, preferences);
      const stamp = new Date().toISOString().slice(0, 10);
      const zipName = `scalegrid-batch-${stamp}.zip`;
      triggerBlobDownload(blob, zipName);
      showNotice('info', `Downloaded ${zipName} containing ${fileCount} optimized files.`);
    } catch {
      showNotice('error', 'Unable to build ZIP archive for this batch.');
    } finally {
      setIsExporting(false);
    }
  }, [items, preferences, showNotice]);

  // Sidebar & Matrix target handlers
  const handleUpdateSingleTarget = useCallback((patch: Partial<ResolutionTarget>) => {
    setSingleTarget((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleApplyPresetPack = useCallback((pack: PresetPack) => {
    setMultiTargets(instantiatePresetTargets(pack));
    setActivePresetId(pack.id);
    setWorkflowMode('multi');
  }, []);

  const handleToggleMultiTarget = useCallback((id: string) => {
    setActivePresetId(null);
    setMultiTargets((prev) => {
      const enabledCount = prev.filter((t) => t.enabled).length;
      return prev.map((t) => {
        if (t.id !== id) return t;
        // Keep at least one target enabled
        if (t.enabled && enabledCount <= 1) return t;
        return { ...t, enabled: !t.enabled };
      });
    });
  }, []);

  const handleAddMatrixTarget = useCallback(() => {
    setActivePresetId(null);
    setWorkflowMode('multi');
    setMultiTargets((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        label: `Custom ${prev.length + 1}`,
        suffix: `-v${prev.length + 1}`,
        enabled: true,
        unitMode: 'dimensions',
        width: 1200,
        height: 1200,
        lockAspectRatio: true,
        scalePercent: 100,
        fitMode: 'inside',
        format: 'webp',
        quality: 82,
        preventUpscale: true,
        backgroundColor: '#ffffff',
      },
    ]);
  }, []);

  const handleUpdateMatrixTarget = useCallback(
    (id: string, patch: Partial<ResolutionTarget>) => {
      setActivePresetId(null);
      setMultiTargets((prev) =>
        prev.map((target) => (target.id === id ? { ...target, ...patch } : target))
      );
    },
    []
  );

  const handleDuplicateMatrixTarget = useCallback((id: string) => {
    setActivePresetId(null);
    setMultiTargets((prev) => {
      const idx = prev.findIndex((t) => t.id === id);
      if (idx === -1) return prev;
      const source = prev[idx];
      const clone: ResolutionTarget = {
        ...source,
        id: `clone-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        label: `${source.label} Copy`,
        suffix: `${source.suffix}-alt`,
      };
      const next = [...prev];
      next.splice(idx + 1, 0, clone);
      return next;
    });
  }, []);

  const handleRemoveMatrixTarget = useCallback((id: string) => {
    setActivePresetId(null);
    setMultiTargets((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((t) => t.id !== id);
      if (!filtered.some((t) => t.enabled) && filtered[0]) {
        filtered[0] = { ...filtered[0], enabled: true };
      }
      return filtered;
    });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleAddFiles(e.target.files);
            e.target.value = '';
          }
        }}
        className="hidden"
      />

      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        readyOutputCount={readySelectedOutputs}
        isExporting={isExporting}
        isProcessing={isProcessing}
        hasItems={items.length > 0}
        onExportAll={handleExportAll}
        onTriggerUpload={handleTriggerUpload}
      />

      {notice && (
        <div
          role="status"
          className={`px-6 py-2.5 text-xs font-medium border-b flex items-center justify-between gap-4 ${
            notice.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-blue-50 border-blue-200 text-blue-900'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs underline underline-offset-2 opacity-80 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <ConfigSidebar
          workflowMode={workflowMode}
          onWorkflowModeChange={setWorkflowMode}
          singleTarget={singleTarget}
          onUpdateSingleTarget={handleUpdateSingleTarget}
          multiTargets={multiTargets}
          onToggleMultiTarget={handleToggleMultiTarget}
          activePresetId={activePresetId}
          onApplyPresetPack={handleApplyPresetPack}
          onOpenMatrix={() => setActiveTab('matrix')}
          preferences={preferences}
          onUpdatePreferences={(patch) =>
            setPreferences((prev) => ({ ...prev, ...patch }))
          }
          formatSupport={formatSupport}
        />

        <main className="flex-1 min-w-0 overflow-x-hidden">
          {activeTab === 'queue' && (
            <BatchQueueView
              items={items}
              activeTargets={activeTargets}
              isProcessing={isProcessing}
              isLoadingSamples={isLoadingSamples}
              onAddFiles={handleAddFiles}
              onTriggerUpload={handleTriggerUpload}
              onLoadSamples={handleLoadSamples}
              onToggleSelect={handleToggleSelect}
              onToggleSelectAll={handleToggleSelectAll}
              onRemoveItem={handleRemoveItem}
              onClearAll={handleClearAll}
              onInspectItem={handleInspectItem}
              onDownloadItem={handleDownloadItem}
              onRenameBase={handleRenameBase}
            />
          )}

          {activeTab === 'matrix' && (
            <ResolutionMatrixView
              workflowMode={workflowMode}
              onEnableMultiMode={() => setWorkflowMode('multi')}
              targets={multiTargets}
              activePresetId={activePresetId}
              onApplyPresetPack={handleApplyPresetPack}
              onAddTarget={handleAddMatrixTarget}
              onUpdateTarget={handleUpdateMatrixTarget}
              onDuplicateTarget={handleDuplicateMatrixTarget}
              onRemoveTarget={handleRemoveMatrixTarget}
              preferences={preferences}
              sampleBaseName={items[0]?.baseName ?? 'museum-facade-hero'}
              formatSupport={formatSupport}
            />
          )}

          {activeTab === 'compare' && (
            <ComparePreviewView
              items={items}
              selectedImageId={compareImageId}
              onSelectImage={setCompareImageId}
              onTriggerUpload={handleTriggerUpload}
              onLoadSamples={handleLoadSamples}
            />
          )}
        </main>
      </div>
    </div>
  );
}
