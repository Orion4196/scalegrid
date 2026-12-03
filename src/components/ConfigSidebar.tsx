import { ArrowUpRight, Lock, Unlock } from 'lucide-react';
import { PRESET_PACKS } from '../data/presets';
import { FORMAT_META } from '../lib/imageProcessor';
import type {
  ExportPreferences,
  FitMode,
  FormatSupportMap,
  NamingPattern,
  OutputFormat,
  PresetPack,
  ResolutionTarget,
  ZipStructure,
} from '../types/resizer';

interface ConfigSidebarProps {
  workflowMode: 'single' | 'multi';
  onWorkflowModeChange: (mode: 'single' | 'multi') => void;
  singleTarget: ResolutionTarget;
  onUpdateSingleTarget: (patch: Partial<ResolutionTarget>) => void;
  multiTargets: ResolutionTarget[];
  onToggleMultiTarget: (id: string) => void;
  activePresetId: string | null;
  onApplyPresetPack: (pack: PresetPack) => void;
  onOpenMatrix: () => void;
  preferences: ExportPreferences;
  onUpdatePreferences: (patch: Partial<ExportPreferences>) => void;
  formatSupport: FormatSupportMap;
}

const FORMAT_OPTIONS: OutputFormat[] = ['webp', 'jpeg', 'png', 'avif'];

const FIT_OPTIONS: { value: FitMode; label: string }[] = [
  { value: 'inside', label: 'Inside' },
  { value: 'cover', label: 'Cover' },
  { value: 'contain', label: 'Contain' },
  { value: 'stretch', label: 'Stretch' },
];

const SCALE_SHORTCUTS = [25, 50, 75, 100];

export function ConfigSidebar({
  workflowMode,
  onWorkflowModeChange,
  singleTarget,
  onUpdateSingleTarget,
  multiTargets,
  onToggleMultiTarget,
  activePresetId,
  onApplyPresetPack,
  onOpenMatrix,
  preferences,
  onUpdatePreferences,
  formatSupport,
}: ConfigSidebarProps) {
  const activeFormatMeta = FORMAT_META[singleTarget.format];
  const enabledMultiCount = multiTargets.filter((t) => t.enabled).length;

  return (
    <aside
      aria-label="Export settings"
      className="w-full lg:w-72 xl:w-80 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col"
    >
      <div className="p-5 space-y-6">
        {/* Output Mode Switcher */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-xs font-semibold text-slate-500">Output Pipeline</h2>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {workflowMode === 'single'
                ? '1 variant / file'
                : `${enabledMultiCount} variants / file`}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => onWorkflowModeChange('single')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workflowMode === 'single'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Single Target
            </button>
            <button
              type="button"
              onClick={() => onWorkflowModeChange('multi')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                workflowMode === 'multi'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Multi-Resolution
            </button>
          </div>
        </section>

        {workflowMode === 'single' ? (
          <>
            {/* Format & Compression */}
            <section className="pt-5 border-t border-slate-200 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-2">
                  Output Format
                </label>
                <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                  {FORMAT_OPTIONS.map((fmt) => {
                    const isSelected = singleTarget.format === fmt;
                    const supported = formatSupport[fmt];
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => onUpdateSingleTarget({ format: fmt })}
                        title={
                          supported
                            ? `Export as ${FORMAT_META[fmt].label}`
                            : `${FORMAT_META[fmt].label} falls back to WebP in this browser`
                        }
                        className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          isSelected
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {FORMAT_META[fmt].label}
                      </button>
                    );
                  })}
                </div>
                {singleTarget.format === 'avif' && !formatSupport.avif && (
                  <p className="mt-2 text-xs text-amber-700 leading-relaxed">
                    Browser canvas AVIF encoding is unavailable; exports will encode as WebP.
                  </p>
                )}
              </div>

              {activeFormatMeta.supportsQuality ? (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="single-quality-range"
                      className="text-xs font-medium text-slate-700"
                    >
                      Compression Quality
                    </label>
                    <span className="font-mono text-xs font-medium tabular-nums text-slate-900">
                      {singleTarget.quality}%
                    </span>
                  </div>
                  <input
                    id="single-quality-range"
                    type="range"
                    min={10}
                    max={100}
                    step={1}
                    value={singleTarget.quality}
                    onChange={(e) =>
                      onUpdateSingleTarget({ quality: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                  <div className="flex justify-between text-[11px] text-slate-500 mt-1">
                    <span>Smaller file</span>
                    <span>Higher fidelity</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  PNG uses lossless compression with full alpha transparency preserved.
                </p>
              )}

              {(!activeFormatMeta.supportsAlpha || singleTarget.fitMode === 'contain') && (
                <div className="flex items-center justify-between pt-1">
                  <label htmlFor="matte-color" className="text-xs font-medium text-slate-700">
                    Background Matte
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      id="matte-color"
                      type="color"
                      value={singleTarget.backgroundColor}
                      onChange={(e) =>
                        onUpdateSingleTarget({ backgroundColor: e.target.value })
                      }
                      className="w-6 h-6 rounded border border-slate-300 cursor-pointer bg-transparent"
                    />
                    <span className="font-mono text-xs uppercase text-slate-600 tabular-nums">
                      {singleTarget.backgroundColor}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Dimensions / Scale Controls */}
            <section className="pt-5 border-t border-slate-200 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-2">
                  Resize Method
                </label>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => onUpdateSingleTarget({ unitMode: 'dimensions' })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      singleTarget.unitMode === 'dimensions'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Dimensions (px)
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSingleTarget({ unitMode: 'scale' })}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      singleTarget.unitMode === 'scale'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Scale (%)
                  </button>
                </div>
              </div>

              {singleTarget.unitMode === 'dimensions' ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                    <div>
                      <label
                        htmlFor="target-width"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Width
                      </label>
                      <input
                        id="target-width"
                        type="number"
                        min={16}
                        max={8192}
                        value={singleTarget.width}
                        onChange={(e) => {
                          const val = Math.max(16, Math.min(8192, Number(e.target.value) || 16));
                          if (singleTarget.lockAspectRatio && singleTarget.width > 0) {
                            const ratio = singleTarget.height / singleTarget.width;
                            const nextHeight = Math.max(
                              16,
                              Math.min(8192, Math.round(val * ratio))
                            );
                            onUpdateSingleTarget({ width: val, height: nextHeight });
                          } else {
                            onUpdateSingleTarget({ width: val });
                          }
                        }}
                        className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSingleTarget({
                          lockAspectRatio: !singleTarget.lockAspectRatio,
                        })
                      }
                      aria-label={
                        singleTarget.lockAspectRatio
                          ? 'Unlock aspect ratio'
                          : 'Lock aspect ratio'
                      }
                      title={
                        singleTarget.lockAspectRatio
                          ? 'Aspect ratio locked'
                          : 'Aspect ratio unlocked'
                      }
                      className={`h-9 w-9 inline-flex items-center justify-center rounded-md border transition-colors ${
                        singleTarget.lockAspectRatio
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      {singleTarget.lockAspectRatio ? (
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                    </button>

                    <div>
                      <label
                        htmlFor="target-height"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Height
                      </label>
                      <input
                        id="target-height"
                        type="number"
                        min={16}
                        max={8192}
                        value={singleTarget.height}
                        onChange={(e) => {
                          const val = Math.max(16, Math.min(8192, Number(e.target.value) || 16));
                          if (singleTarget.lockAspectRatio && singleTarget.height > 0) {
                            const ratio = singleTarget.width / singleTarget.height;
                            const nextWidth = Math.max(
                              16,
                              Math.min(8192, Math.round(val * ratio))
                            );
                            onUpdateSingleTarget({ height: val, width: nextWidth });
                          } else {
                            onUpdateSingleTarget({ height: val });
                          }
                        }}
                        className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Fit Behavior
                    </label>
                    <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg">
                      {FIT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onUpdateSingleTarget({ fitMode: opt.value })}
                          className={`px-1.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                            singleTarget.fitMode === opt.value
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500 leading-snug">
                      {singleTarget.fitMode === 'inside' &&
                        'Fits within width & height while preserving original aspect ratio.'}
                      {singleTarget.fitMode === 'cover' &&
                        'Crops centered to fill exact width & height dimensions.'}
                      {singleTarget.fitMode === 'contain' &&
                        'Fits inside exact canvas dimensions with background matte.'}
                      {singleTarget.fitMode === 'stretch' &&
                        'Stretches image to exact width & height without cropping.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <label htmlFor="scale-range" className="text-xs font-medium text-slate-700">
                      Scale Percentage
                    </label>
                    <span className="font-mono text-xs font-medium tabular-nums text-slate-900">
                      {singleTarget.scalePercent}%
                    </span>
                  </div>
                  <input
                    id="scale-range"
                    type="range"
                    min={10}
                    max={200}
                    step={5}
                    value={singleTarget.scalePercent}
                    onChange={(e) =>
                      onUpdateSingleTarget({ scalePercent: Number(e.target.value) })
                    }
                    className="w-full"
                  />
                  <div className="grid grid-cols-4 gap-1">
                    {SCALE_SHORTCUTS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => onUpdateSingleTarget({ scalePercent: pct })}
                        className={`py-1.5 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                          singleTarget.scalePercent === pct
                            ? 'border-blue-600 bg-blue-50 text-blue-700 font-medium'
                            : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900'
                        }`}
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={singleTarget.preventUpscale}
                  onChange={(e) =>
                    onUpdateSingleTarget({ preventUpscale: e.target.checked })
                  }
                  className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <span className="text-xs text-slate-700">Do not upscale smaller sources</span>
              </label>
            </section>
          </>
        ) : (
          /* Multi-Resolution Quick Panel */
          <section className="pt-5 border-t border-slate-200 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-2">
                Resolution Presets
              </label>
              <div className="space-y-1.5">
                {PRESET_PACKS.map((pack) => {
                  const isActive = activePresetId === pack.id;
                  return (
                    <button
                      key={pack.id}
                      type="button"
                      onClick={() => onApplyPresetPack(pack)}
                      className={`w-full text-left px-3 py-2.5 rounded-md border transition-colors ${
                        isActive
                          ? 'border-blue-600 bg-blue-50/50 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{pack.name}</span>
                        <span className="font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                          {pack.targets.length}x
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                        {pack.targets
                          .map((t) =>
                            t.unitMode === 'scale' ? `${t.scalePercent}%` : `${t.width}w`
                          )
                          .join(' · ')}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-500">Active Targets</span>
                <button
                  type="button"
                  onClick={onOpenMatrix}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                >
                  <span>Edit Matrix</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {multiTargets.map((target) => (
                  <label
                    key={target.id}
                    className="flex items-center justify-between gap-2 px-3 py-2 cursor-pointer hover:bg-slate-50 transition-colors"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <input
                        type="checkbox"
                        checked={target.enabled}
                        onChange={() => onToggleMultiTarget(target.id)}
                        className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 shrink-0"
                      />
                      <span className="text-xs font-medium text-slate-800 truncate">
                        {target.label}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-slate-500 shrink-0">
                      {target.unitMode === 'scale'
                        ? `${target.scalePercent}%`
                        : `${target.width}×${target.height}`}{' '}
                      · {FORMAT_META[target.format].label}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Export Naming & Archive Layout */}
        <section className="pt-5 border-t border-slate-200 space-y-3">
          <h2 className="text-xs font-semibold text-slate-500">Packaging & Naming</h2>

          <div>
            <label
              htmlFor="naming-pattern"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Filename Template
            </label>
            <select
              id="naming-pattern"
              value={preferences.namingPattern}
              onChange={(e) =>
                onUpdatePreferences({ namingPattern: e.target.value as NamingPattern })
              }
              className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="suffix">Append suffix (photo-960w.webp)</option>
              <option value="dimensions">Append dimensions (photo_960x540.webp)</option>
              <option value="prefix">Prepend prefix (960w-photo.webp)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="zip-structure"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              ZIP Folder Layout
            </label>
            <select
              id="zip-structure"
              value={preferences.zipStructure}
              onChange={(e) =>
                onUpdatePreferences({ zipStructure: e.target.value as ZipStructure })
              }
              className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="flat">Flat directory (all files in root)</option>
              <option value="by-target">Group folders by resolution target</option>
              <option value="by-source">Group folders by source image</option>
            </select>
          </div>
        </section>
      </div>
    </aside>
  );
}
