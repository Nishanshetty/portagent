import React, { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  FileCode2,
  FileText,
  FolderTree,
  Minus,
} from 'lucide-react';
import type {
  ArtifactCategory,
  ExportArtifact,
  ExporterPlugin,
  ExportResult,
} from '../core/plugin';
import type { UniversalProject } from '../core/schema';
import { cleanPrompt } from '../transformers/cleanPrompt';

interface ExportViewProps {
  project: UniversalProject;
  exporters: ExporterPlugin[];
  onBackToProjects: () => void;
}

type PreviewTabId = 'instructions' | 'knowledge' | 'capabilities' | 'chats' | 'handoff' | 'setup';

const PREVIEW_TABS: Array<{ id: PreviewTabId; label: string; categories: ArtifactCategory[] }> = [
  { id: 'instructions', label: 'Instructions', categories: ['instructions'] },
  { id: 'knowledge', label: 'Knowledge', categories: ['knowledge'] },
  { id: 'capabilities', label: 'Capabilities', categories: ['capabilities'] },
  { id: 'chats', label: 'Chats', categories: ['chats'] },
  { id: 'handoff', label: 'Handoff', categories: ['handoff'] },
  { id: 'setup', label: 'Setup & Manifest', categories: ['setup', 'manifest'] },
];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const ExportView: React.FC<ExportViewProps> = ({
  project,
  exporters,
  onBackToProjects,
}) => {
  const [selectedExporterId, setSelectedExporterId] = useState<string>(
    exporters[0]?.id || 'gemini-gem-pack'
  );
  const [cleanPromptEnabled, setCleanPromptEnabled] = useState<boolean>(true);
  const [includeChats, setIncludeChats] = useState<boolean>(true);
  const [includeHandoff, setIncludeHandoff] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<PreviewTabId>('instructions');
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [showRawInstructions, setShowRawInstructions] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);

  const activeExporter = useMemo(
    () => exporters.find((e) => e.id === selectedExporterId) || exporters[0],
    [exporters, selectedExporterId]
  );

  useEffect(() => {
    if (!activeExporter) {
      setExportResult(null);
      return;
    }
    let cancelled = false;
    Promise.resolve(
      activeExporter.exportProject(project, {
        cleanPrompt: cleanPromptEnabled,
        includeChats,
        includeHandoff,
      })
    ).then((res) => {
      if (!cancelled) {
        setExportResult(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeExporter, project, cleanPromptEnabled, includeChats, includeHandoff]);

  const promptAnalysis = useMemo(
    () => cleanPrompt(project.instructions.systemPrompt, activeExporter?.targetClient),
    [project.instructions.systemPrompt, activeExporter?.targetClient]
  );

  const artifactsForActiveTab = useMemo(() => {
    if (!exportResult) return [];
    const tabConfig = PREVIEW_TABS.find((t) => t.id === activeTab);
    if (!tabConfig) return [];
    return exportResult.artifacts.filter((a) => tabConfig.categories.includes(a.category));
  }, [exportResult, activeTab]);

  // Keep selectedPath aligned with active tab & available artifacts
  useEffect(() => {
    if (!exportResult) return;
    const stillValid = artifactsForActiveTab.some((a) => a.path === selectedPath);
    if (!stillValid) {
      setSelectedPath(artifactsForActiveTab[0]?.path || null);
    }
  }, [artifactsForActiveTab, selectedPath, exportResult]);

  const activeArtifact: ExportArtifact | null = useMemo(() => {
    if (!exportResult) return null;
    return (
      artifactsForActiveTab.find((a) => a.path === selectedPath) ||
      artifactsForActiveTab[0] ||
      null
    );
  }, [exportResult, artifactsForActiveTab, selectedPath]);

  const handleSelectArtifactFromTree = (artifact: ExportArtifact) => {
    const matchingTab = PREVIEW_TABS.find((t) => t.categories.includes(artifact.category));
    if (matchingTab) {
      setActiveTab(matchingTab.id);
    }
    setSelectedPath(artifact.path);
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Fallback ignored in restricted clipboard contexts
    }
  };

  const handleDownloadZip = async () => {
    if (!exportResult || isDownloading) return;
    setIsDownloading(true);
    try {
      const zip = new JSZip();
      for (const artifact of exportResult.artifacts) {
        zip.file(artifact.path, artifact.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = exportResult.bundleFilename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } finally {
      setIsDownloading(false);
    }
  };

  if (!activeExporter || !exportResult) {
    return null;
  }

  const displayedContent =
    activeTab === 'instructions' && showRawInstructions
      ? project.instructions.systemPrompt || '_No raw system prompt present._'
      : typeof activeArtifact?.content === 'string'
        ? activeArtifact.content
        : '[Binary artifact]';

  return (
    <section className="mx-auto max-w-7xl space-y-6 px-6 py-8">
      {/* Top Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBackToProjects}
            className="mt-0.5 inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Projects
          </button>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
              {project.identity.name}
            </h1>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
              Source: {project.identity.sourceClient} · {exportResult.summary.totalFiles} files in
              output · {exportResult.summary.knowledgeFiles} knowledge ·{' '}
              {exportResult.summary.chatThreads} chats
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={isDownloading}
            onClick={handleDownloadZip}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <Download className="h-4 w-4" />
            {isDownloading ? 'Generating .zip…' : 'Download .zip'}
          </button>
        </div>
      </div>

      {/* Lossy-Conversion Warnings Banner */}
      {exportResult.warnings.length > 0 && (
        <div
          role="region"
          aria-label="Conversion compatibility warnings"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="space-y-1.5">
              <p className="font-semibold text-amber-950">
                Lossy-conversion notice for {activeExporter.targetClient} (nothing dropped silently)
              </p>
              <ul className="list-disc space-y-1 pl-4 text-amber-900">
                {exportResult.warnings.map((warning, idx) => (
                  <li key={idx}>{warning}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Main 2-Column Export Studio */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Target Client, Toggles & Artifact Tree */}
        <aside className="space-y-5 lg:col-span-4">
          {/* Dynamic Target Client Selector */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-semibold tracking-wide text-slate-500">
              Target Client
            </h2>
            <div className="mt-3 space-y-2.5">
              {exporters.map((exporter) => {
                const isSelected = exporter.id === activeExporter.id;
                return (
                  <button
                    key={exporter.id}
                    type="button"
                    onClick={() => setSelectedExporterId(exporter.id)}
                    className={`w-full rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50/50'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {exporter.name}
                      </span>
                      <span
                        className={`text-xs font-medium ${
                          isSelected ? 'text-blue-700' : 'text-slate-500'
                        }`}
                      >
                        {isSelected ? 'Selected' : 'Select'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {exporter.description}
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 border-t border-slate-200/80 pt-2.5 text-xs">
                      <CapabilitySupportItem
                        label="Instructions"
                        supported={exporter.supports.systemInstructions}
                      />
                      <CapabilitySupportItem
                        label="Knowledge"
                        supported={exporter.supports.knowledgeFiles}
                      />
                      <CapabilitySupportItem
                        label="MCP Servers"
                        supported={exporter.supports.mcpServers}
                      />
                      <CapabilitySupportItem
                        label="Scoped Rules"
                        supported={exporter.supports.scopedRules}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transform Options */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-xs font-semibold tracking-wide text-slate-500">
              Transform Options
            </h2>
            <div className="mt-3 space-y-3.5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={cleanPromptEnabled}
                  onChange={(e) => {
                    setCleanPromptEnabled(e.target.checked);
                    if (!e.target.checked) setShowRawInstructions(false);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <div className="text-sm">
                  <span className="font-medium text-slate-900">
                    Clean source-specific XML &amp; phrasing
                  </span>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {promptAnalysis.changesApplied.length > 0
                      ? promptAnalysis.changesApplied.join('; ')
                      : 'Converts vendor tags (e.g. <role>, <antArtifact>) to portable Markdown.'}
                  </p>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={includeChats}
                  onChange={(e) => setIncludeChats(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <div className="text-sm">
                  <span className="font-medium text-slate-900">
                    Include conversation history
                  </span>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Export {project.conversations.length} thread(s) as Markdown inside{' '}
                    <span className="font-mono">chats/</span>.
                  </p>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={includeHandoff}
                  onChange={(e) => setIncludeHandoff(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                <div className="text-sm">
                  <span className="font-medium text-slate-900">
                    Generate HANDOFF.md briefing
                  </span>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Includes continuity summary, file inventory, and kickoff prompt.
                  </p>
                </div>
              </label>
            </div>
          </div>

          {/* Bundle File Tree */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-500">
                <FolderTree className="h-3.5 w-3.5" />
                Bundle Files
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {exportResult.artifacts.length} files
              </span>
            </div>

            <ul className="mt-3 max-h-72 divide-y divide-slate-100 overflow-y-auto">
              {exportResult.artifacts.map((artifact) => {
                const isActive = activeArtifact?.path === artifact.path;
                return (
                  <li key={artifact.path}>
                    <button
                      type="button"
                      onClick={() => handleSelectArtifactFromTree(artifact)}
                      className={`flex w-full items-center justify-between gap-3 px-2 py-2 text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-blue-50 font-medium text-blue-900'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span className="truncate font-mono">{artifact.path}</span>
                      <span className="shrink-0 font-mono tabular-nums text-slate-400">
                        {formatBytes(artifact.sizeBytes)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        {/* Right Main Viewport: Preview Tabs & Inspector */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white lg:col-span-8">
          {/* Category Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 px-3 py-2">
            {PREVIEW_TABS.map((tab) => {
              const count = exportResult.artifacts.filter((a) =>
                tab.categories.includes(a.category)
              ).length;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono tabular-nums text-slate-400">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Multi-File Sub-Selector when a tab has > 1 file */}
          {artifactsForActiveTab.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
              {artifactsForActiveTab.map((artifact) => {
                const isSelected = activeArtifact?.path === artifact.path;
                const shortLabel = artifact.path.split('/').pop() || artifact.path;
                return (
                  <button
                    key={artifact.path}
                    type="button"
                    onClick={() => setSelectedPath(artifact.path)}
                    className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-2.5 py-1 font-mono text-xs transition-colors ${
                      isSelected
                        ? 'border-blue-600 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <FileCode2 className="h-3 w-3 shrink-0" />
                    <span className="max-w-[200px] truncate">{shortLabel}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Inspector Header & Copy Action */}
          {activeArtifact ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                    <span className="truncate font-mono text-sm font-medium text-slate-900">
                      {activeArtifact.path}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {activeArtifact.description || activeArtifact.mimeType} ·{' '}
                    <span className="font-mono tabular-nums">
                      {formatBytes(activeArtifact.sizeBytes)}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {activeTab === 'instructions' && cleanPromptEnabled && (
                    <button
                      type="button"
                      onClick={() => setShowRawInstructions((prev) => !prev)}
                      className="inline-flex min-h-[34px] items-center whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {showRawInstructions ? 'View Normalized' : 'Compare Original'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleCopyText(activeArtifact.path, displayedContent)}
                    className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    {copiedKey === activeArtifact.path ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy Content
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="max-h-[580px] overflow-auto bg-slate-950 p-5 text-slate-100">
                <pre className="whitespace-pre-wrap break-words font-mono text-xs leading-relaxed">
                  {displayedContent}
                </pre>
              </div>
            </>
          ) : (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-900">
                No files generated for this section
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {activeTab === 'chats' && !includeChats
                  ? 'Conversation export is currently disabled in Transform Options.'
                  : activeTab === 'handoff' && !includeHandoff
                    ? 'HANDOFF.md generation is currently disabled in Transform Options.'
                    : `The selected project does not contain ${activeTab} items for ${activeExporter.name}.`}
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

const CapabilitySupportItem: React.FC<{ label: string; supported: boolean }> = ({
  label,
  supported,
}) => (
  <div className="flex items-center gap-1.5">
    {supported ? (
      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
    ) : (
      <Minus className="h-3.5 w-3.5 shrink-0 text-amber-600" />
    )}
    <span className={supported ? 'text-slate-700' : 'text-slate-500'}>
      {label} {supported ? '' : '(fallback)'}
    </span>
  </div>
);
