import type { UniversalProject } from './schema';

export interface ImportInspectionInput {
  file: File;
  extension: string;
  zipEntryNames?: string[];
  textSample?: string;
}

export interface ImportStats {
  filesScanned: number;
  projectsDetected: number;
  conversationsLinked: number;
  knowledgeFilesParsed: number;
}

export interface ImportResult {
  importerId: string;
  sourceClient: string;
  projects: UniversalProject[];
  warnings: string[];
  stats: ImportStats;
}

export interface ImporterPlugin {
  id: string;
  name: string;
  sourceClient: string;
  description: string;
  acceptedExtensions: string[];
  canImport(input: ImportInspectionInput): Promise<boolean> | boolean;
  importFromFile(file: File): Promise<ImportResult>;
}

export type ArtifactCategory =
  | 'setup'
  | 'instructions'
  | 'knowledge'
  | 'capabilities'
  | 'chats'
  | 'handoff'
  | 'manifest';

export interface ExportArtifact {
  path: string;
  content: string | Uint8Array;
  mimeType: string;
  category: ArtifactCategory;
  description?: string;
  sizeBytes: number;
}

export interface ExportOptions {
  cleanPrompt: boolean;
  includeChats: boolean;
  includeHandoff: boolean;
  includeRawMetadata?: boolean;
}

export interface ExportSummary {
  totalFiles: number;
  knowledgeFiles: number;
  chatThreads: number;
  preservedFallbacks: number;
}

export interface ExportResult {
  targetId: string;
  targetName: string;
  projectName: string;
  bundleFilename: string;
  artifacts: ExportArtifact[];
  warnings: string[];
  summary: ExportSummary;
}

export interface ExporterCapabilitySupport {
  systemInstructions: boolean;
  knowledgeFiles: boolean;
  mcpServers: boolean;
  scopedRules: boolean;
  skills: boolean;
  conversations: boolean;
}

export interface ExporterPlugin {
  id: string;
  name: string;
  targetClient: string;
  description: string;
  badgeLabel: string;
  supports: ExporterCapabilitySupport;
  exportProject(project: UniversalProject, options: ExportOptions): Promise<ExportResult> | ExportResult;
}
