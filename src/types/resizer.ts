export type OutputFormat = 'webp' | 'jpeg' | 'png' | 'avif';

export type ResizeUnitMode = 'dimensions' | 'scale';

export type FitMode = 'inside' | 'cover' | 'contain' | 'stretch';

export type WorkspaceTab = 'queue' | 'matrix' | 'compare';

export type ZipStructure = 'flat' | 'by-target' | 'by-source';

export type NamingPattern = 'suffix' | 'dimensions' | 'prefix';

export interface ResolutionTarget {
  id: string;
  label: string;
  suffix: string;
  enabled: boolean;
  unitMode: ResizeUnitMode;
  width: number;
  height: number;
  lockAspectRatio: boolean;
  scalePercent: number;
  fitMode: FitMode;
  format: OutputFormat;
  quality: number; // 10 - 100
  preventUpscale: boolean;
  backgroundColor: string;
}

export interface PresetPack {
  id: string;
  name: string;
  category: string;
  summary: string;
  targets: Omit<ResolutionTarget, 'id'>[];
}

export interface ProcessedVariant {
  targetId: string;
  targetLabel: string;
  filename: string;
  format: OutputFormat;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  blob: Blob;
  previewUrl: string;
  durationMs: number;
  fallbackUsed?: boolean;
}

export type QueueItemStatus = 'pending' | 'processing' | 'ready' | 'error';

export interface QueueImageItem {
  id: string;
  file: File;
  name: string;
  baseName: string;
  originalFormat: string;
  originalWidth: number;
  originalHeight: number;
  originalSizeBytes: number;
  originalUrl: string;
  selected: boolean;
  status: QueueItemStatus;
  errorMessage?: string;
  variants: ProcessedVariant[];
  isSample?: boolean;
}

export interface ExportPreferences {
  namingPattern: NamingPattern;
  zipStructure: ZipStructure;
  stripMetadata: boolean;
}

export interface FormatSupportMap {
  webp: boolean;
  jpeg: boolean;
  png: boolean;
  avif: boolean;
}
