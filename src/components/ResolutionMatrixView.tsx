import { useState } from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import { PRESET_PACKS } from '../data/presets';
import { FORMAT_META, generateSrcsetSnippet } from '../lib/imageProcessor';
import type {
  ExportPreferences,
  FitMode,
  FormatSupportMap,
  OutputFormat,
  PresetPack,
  ResolutionTarget,
  ResizeUnitMode,
} from '../types/resizer';

interface ResolutionMatrixViewProps {
  workflowMode: 'single' | 'multi';
  onEnableMultiMode: () => void;
  targets: ResolutionTarget[];
  activePresetId: string | null;
  onApplyPresetPack: (pack: PresetPack) => void;
  onAddTarget: () => void;
  onUpdateTarget: (id: string, patch: Partial<ResolutionTarget>) => void;
  onDuplicateTarget: (id: string) => void;
  onRemoveTarget: (id: string) => void;
  preferences: ExportPreferences;
  sampleBaseName: string;
  formatSupport: FormatSupportMap;
}

export function ResolutionMatrixView({
  workflowMode,
  onEnableMultiMode,
  targets,
  activePresetId,
  onApplyPresetPack,
  onAddTarget,
  onUpdateTarget,
  onDuplicateTarget,
  onRemoveTarget,
  preferences,
  sampleBaseName,
  formatSupport,
}: ResolutionMatrixViewProps) {
  const [copied, setCopied] = useState(false);
  const enabledCount = targets.filter((t) => t.enabled).length;
  const snippet = generateSrcsetSnippet(sampleBaseName || 'hero-image', targets, preferences);

  const handleCopySnippet = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in restricted contexts
    }
  };

  return (
    <div className="p-5 lg:p-6 space-y-6 max-w-[1200px]">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-semibold text-slate-900">
            Multi-Resolution Matrix
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Generate multiple dimensions and output formats per source image in a single batch run.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {workflowMode === 'single' && (
            <button
              type="button"
              onClick={onEnableMultiMode}
              className="px-3.5 py-2 rounded-md border border-blue-600 bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100 transition-colors whitespace-nowrap"
            >
              Activate Multi-Resolution Mode
            </button>
          )}
          <button
            type="button"
            onClick={onAddTarget}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Resolution Target</span>
          </button>
        </div>
      </div>

      {/* Preset Packs Grid */}
      <section aria-label="Workflow preset packs">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-xs font-semibold text-slate-500">Workflow Preset Packs</h2>
          <span className="text-xs text-slate-500">
            Select a preset to populate targets instantly
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
          {PRESET_PACKS.map((pack) => {
            const isActive = activePresetId === pack.id && workflowMode === 'multi';
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => onApplyPresetPack(pack)}
                className={`text-left p-4 rounded-lg border transition-colors flex flex-col justify-between ${
                  isActive
                    ? 'border-blue-600 bg-blue-50/40'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span>{pack.category}</span>
                    <span className="font-mono tabular-nums">{pack.targets.length} outputs</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-sm font-semibold text-slate-900">
                    {pack.name}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{pack.summary}</p>
                </div>
                <div className="mt-3 pt-2.5 border-t border-slate-100 font-mono text-[11px] tabular-nums text-slate-500 truncate">
                  {pack.targets
                    .map((t) =>
                      t.unitMode === 'scale'
                        ? `${t.scalePercent}% ${FORMAT_META[t.format].label}`
                        : `${t.width}×${t.height} ${FORMAT_META[t.format].label}`
                    )
                    .join(' · ')}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Editable Matrix Table */}
      <section aria-label="Configured resolution targets">
        <div className="flex items-center justify-between mb-2.5">
          <h2 className="text-xs font-semibold text-slate-500">
            Output Targets ({enabledCount} of {targets.length} enabled)
          </h2>
          {workflowMode === 'single' && (
            <span className="text-xs text-amber-700">
              Currently exporting Single Target mode — switch to Multi-Resolution to run all rows.
            </span>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pl-4 pr-2 w-10">On</th>
                  <th className="py-2.5 px-2">Label</th>
                  <th className="py-2.5 px-2">Suffix</th>
                  <th className="py-2.5 px-2">Mode</th>
                  <th className="py-2.5 px-2">Size</th>
                  <th className="py-2.5 px-2">Fit</th>
                  <th className="py-2.5 px-2">Format</th>
                  <th className="py-2.5 px-2 text-right">Quality</th>
                  <th className="py-2.5 pl-2 pr-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {targets.map((target) => {
                  const fmtMeta = FORMAT_META[target.format];
                  return (
                    <tr
                      key={target.id}
                      className={`hover:bg-slate-50/60 transition-colors ${
                        target.enabled ? '' : 'opacity-55'
                      }`}
                    >
                      <td className="py-2.5 pl-4 pr-2 align-middle">
                        <input
                          type="checkbox"
                          checked={target.enabled}
                          aria-label={`Enable ${target.label}`}
                          onChange={(e) =>
                            onUpdateTarget(target.id, { enabled: e.target.checked })
                          }
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                        />
                      </td>

                      <td className="py-2.5 px-2 align-middle">
                        <input
                          type="text"
                          value={target.label}
                          aria-label="Target label"
                          onChange={(e) =>
                            onUpdateTarget(target.id, { label: e.target.value })
                          }
                          className="h-8 w-36 px-2 rounded border border-slate-300 bg-white text-xs font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
                        />
                      </td>

                      <td className="py-2.5 px-2 align-middle">
                        <input
                          type="text"
                          value={target.suffix}
                          aria-label="Filename suffix"
                          onChange={(e) =>
                            onUpdateTarget(target.id, { suffix: e.target.value })
                          }
                          className="h-8 w-24 px-2 rounded border border-slate-300 bg-white font-mono text-xs text-slate-800 focus:border-blue-600 focus:outline-none"
                        />
                      </td>

                      <td className="py-2.5 px-2 align-middle">
                        <select
                          aria-label="Resize unit mode"
                          value={target.unitMode}
                          onChange={(e) =>
                            onUpdateTarget(target.id, {
                              unitMode: e.target.value as ResizeUnitMode,
                            })
                          }
                          className="h-8 px-2 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                        >
                          <option value="dimensions">Pixels</option>
                          <option value="scale">Scale %</option>
                        </select>
                      </td>

                      <td className="py-2.5 px-2 align-middle whitespace-nowrap">
                        {target.unitMode === 'dimensions' ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={16}
                              max={8192}
                              aria-label="Width in pixels"
                              value={target.width}
                              onChange={(e) =>
                                onUpdateTarget(target.id, {
                                  width: Math.max(16, Math.min(8192, Number(e.target.value) || 16)),
                                })
                              }
                              className="h-8 w-16 px-2 rounded border border-slate-300 bg-white font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                            />
                            <span className="text-slate-400">×</span>
                            <input
                              type="number"
                              min={16}
                              max={8192}
                              aria-label="Height in pixels"
                              value={target.height}
                              onChange={(e) =>
                                onUpdateTarget(target.id, {
                                  height: Math.max(
                                    16,
                                    Math.min(8192, Number(e.target.value) || 16)
                                  ),
                                })
                              }
                              className="h-8 w-16 px-2 rounded border border-slate-300 bg-white font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                            />
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={10}
                              max={200}
                              aria-label="Scale percentage"
                              value={target.scalePercent}
                              onChange={(e) =>
                                onUpdateTarget(target.id, {
                                  scalePercent: Math.max(
                                    10,
                                    Math.min(200, Number(e.target.value) || 50)
                                  ),
                                })
                              }
                              className="h-8 w-20 px-2 rounded border border-slate-300 bg-white font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                            />
                            <span className="font-mono text-slate-500">%</span>
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-2 align-middle">
                        <select
                          aria-label="Fit mode"
                          disabled={target.unitMode === 'scale'}
                          value={target.fitMode}
                          onChange={(e) =>
                            onUpdateTarget(target.id, { fitMode: e.target.value as FitMode })
                          }
                          className="h-8 px-2 rounded border border-slate-300 bg-white text-xs text-slate-900 disabled:bg-slate-100 disabled:text-slate-400 focus:border-blue-600 focus:outline-none"
                        >
                          <option value="inside">Inside</option>
                          <option value="cover">Cover</option>
                          <option value="contain">Contain</option>
                          <option value="stretch">Stretch</option>
                        </select>
                      </td>

                      <td className="py-2.5 px-2 align-middle">
                        <select
                          aria-label="Output format"
                          value={target.format}
                          onChange={(e) =>
                            onUpdateTarget(target.id, {
                              format: e.target.value as OutputFormat,
                            })
                          }
                          className="h-8 px-2 rounded border border-slate-300 bg-white text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                        >
                          <option value="webp">WebP</option>
                          <option value="jpeg">JPEG</option>
                          <option value="png">PNG</option>
                          <option value="avif">
                            {formatSupport.avif ? 'AVIF' : 'AVIF (WebP fallback)'}
                          </option>
                        </select>
                      </td>

                      <td className="py-2.5 px-2 align-middle text-right whitespace-nowrap">
                        {fmtMeta.supportsQuality ? (
                          <div className="inline-flex items-center justify-end gap-1">
                            <input
                              type="number"
                              min={10}
                              max={100}
                              aria-label="Compression quality"
                              value={target.quality}
                              onChange={(e) =>
                                onUpdateTarget(target.id, {
                                  quality: Math.max(
                                    10,
                                    Math.min(100, Number(e.target.value) || 80)
                                  ),
                                })
                              }
                              className="h-8 w-14 px-2 text-right rounded border border-slate-300 bg-white font-mono text-xs tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                            />
                            <span className="font-mono text-slate-500">%</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">Lossless</span>
                        )}
                      </td>

                      <td className="py-2.5 pl-2 pr-4 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onDuplicateTarget(target.id)}
                            title="Duplicate target row"
                            className="h-8 px-2 rounded text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                          >
                            Clone
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveTarget(target.id)}
                            disabled={targets.length <= 1}
                            aria-label={`Remove ${target.label}`}
                            className="h-8 w-8 inline-flex items-center justify-center rounded text-slate-400 hover:text-red-700 hover:bg-red-50 disabled:opacity-30 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Responsive HTML <picture> / srcset Snippet */}
      <section aria-label="Generated HTML srcset snippet" className="bg-white border border-slate-200 rounded-lg">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xs font-semibold text-slate-900">
              Generated Responsive HTML Markup
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Ready-to-paste picture element reflecting your active targets and filename pattern.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopySnippet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                <span>Copy Markup</span>
              </>
            )}
          </button>
        </div>
        <pre className="p-4 overflow-x-auto font-mono text-xs leading-relaxed text-slate-800 bg-slate-50/70">
          <code>{snippet}</code>
        </pre>
      </section>
    </div>
  );
}
