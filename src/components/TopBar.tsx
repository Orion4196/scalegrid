import { Download, Layers, Upload } from 'lucide-react';
import type { WorkspaceTab } from '../types/resizer';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  readyOutputCount: number;
  isExporting: boolean;
  isProcessing: boolean;
  hasItems: boolean;
  onExportAll: () => void;
  onTriggerUpload: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: 'queue', label: 'Batch Queue' },
  { id: 'matrix', label: 'Resolution Matrix' },
  { id: 'compare', label: 'Compare Preview' },
];

export function TopBar({
  activeTab,
  onTabChange,
  readyOutputCount,
  isExporting,
  isProcessing,
  hasItems,
  onExportAll,
  onTriggerUpload,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Single-line Brand Wordmark */}
      <button
        type="button"
        onClick={() => onTabChange('queue')}
        className="flex items-center gap-2.5 text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 rounded"
      >
        <span className="w-7 h-7 rounded-md bg-slate-900 text-white flex items-center justify-center shrink-0">
          <Layers className="w-4 h-4" aria-hidden="true" />
        </span>
        <span className="font-display text-base font-bold tracking-tight">ScaleGrid</span>
      </button>

      {/* Zone 2: Clean single-line navigation links */}
      <nav aria-label="Workspace views" className="flex items-center gap-6 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative h-14 inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-600 ${
                isActive
                  ? 'text-slate-900 after:content-[""] after:absolute after:bottom-0 after:inset-x-0 after:h-0.5 after:bg-blue-600'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        {hasItems ? (
          <button
            type="button"
            onClick={onExportAll}
            disabled={isExporting || isProcessing || readyOutputCount === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {isExporting
                ? 'Packaging ZIP...'
                : readyOutputCount > 1
                  ? `Export ZIP (${readyOutputCount})`
                  : 'Export Output'}
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Upload className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add Images</span>
          </button>
        )}
      </div>
    </header>
  );
}
