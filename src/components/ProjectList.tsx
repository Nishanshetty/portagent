import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Search } from 'lucide-react';
import type { ImportResult } from '../core/plugin';
import type { UniversalProject } from '../core/schema';

interface ProjectListProps {
  filename: string;
  importResult: ImportResult;
  onSelectProject: (project: UniversalProject) => void;
  onBackToImport: () => void;
}

export const ProjectList: React.FC<ProjectListProps> = ({
  filename,
  importResult,
  onSelectProject,
  onBackToImport,
}) => {
  const [query, setQuery] = useState('');

  const filteredProjects = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return importResult.projects;
    return importResult.projects.filter(
      (p) =>
        p.identity.name.toLowerCase().includes(trimmed) ||
        p.identity.description.toLowerCase().includes(trimmed) ||
        p.instructions.systemPrompt.toLowerCase().includes(trimmed)
    );
  }, [importResult.projects, query]);

  const totalCapabilities = useMemo(
    () =>
      importResult.projects.reduce(
        (acc, p) =>
          acc +
          p.capabilities.mcpServers.length +
          p.rules.length +
          p.capabilities.skills.length +
          p.capabilities.tools.length,
        0
      ),
    [importResult.projects]
  );

  return (
    <section className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span className="font-mono">{filename}</span>
            <span aria-hidden="true">·</span>
            <span>Importer: {importResult.sourceClient}</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Select a Project to Migrate
          </h1>
        </div>

        <button
          type="button"
          onClick={onBackToImport}
          className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Load Another Archive
        </button>
      </div>

      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <p className="text-xs text-slate-500">Detected Projects</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {importResult.stats.projectsDetected}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Knowledge Docs</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {importResult.stats.knowledgeFilesParsed}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Conversations</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {importResult.stats.conversationsLinked}
          </p>
        </div>
        <div className="p-4">
          <p className="text-xs text-slate-500">Capabilities &amp; Rules</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {totalCapabilities}
          </p>
        </div>
      </div>

      {/* Import Warnings */}
      {importResult.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <div className="space-y-1">
              <p className="font-medium">Import Notes</p>
              <ul className="list-disc space-y-0.5 pl-4 text-amber-800">
                {importResult.warnings.map((w, idx) => (
                  <li key={idx}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      {importResult.projects.length > 1 && (
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter detected projects by name, description, or prompt text…"
            className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>
      )}

      {/* Project List */}
      {filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-900">No matching projects found</p>
          <p className="mt-1 text-sm text-slate-500">
            Clear your search query to view all {importResult.projects.length} normalized projects.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="mt-4 inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {filteredProjects.map((project) => {
            const mcpCount = project.capabilities.mcpServers.length;
            const ruleCount = project.rules.length;
            const skillCount = project.capabilities.skills.length;
            const toolCount = project.capabilities.tools.length;
            const hasPrompt = project.instructions.systemPrompt.trim().length > 0;

            return (
              <div
                key={project.identity.id}
                className="flex flex-col justify-between gap-5 p-6 transition-colors hover:bg-slate-50/70 md:flex-row md:items-center"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <h2 className="text-lg font-semibold text-slate-900">
                      {project.identity.name}
                    </h2>
                    <span className="text-xs text-slate-500">
                      {project.identity.sourceClient}
                      {project.identity.updatedAt
                        ? ` · Updated ${project.identity.updatedAt.slice(0, 10)}`
                        : ''}
                    </span>
                  </div>

                  <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">
                    {project.identity.description ||
                      (hasPrompt
                        ? project.instructions.systemPrompt.replace(/<[^>]+>/g, ' ').trim()
                        : 'No description or system instructions provided.')}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 font-mono text-xs tabular-nums text-slate-500">
                    <span>{hasPrompt ? 'System Prompt' : 'No Prompt'}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {project.knowledge.length} knowledge doc
                      {project.knowledge.length === 1 ? '' : 's'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {project.conversations.length} chat
                      {project.conversations.length === 1 ? '' : 's'}
                    </span>
                    {(mcpCount > 0 || ruleCount > 0 || skillCount > 0 || toolCount > 0) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-700">
                          {[
                            mcpCount > 0 ? `${mcpCount} MCP` : '',
                            ruleCount > 0 ? `${ruleCount} rules` : '',
                            skillCount > 0 ? `${skillCount} skills` : '',
                            toolCount > 0 ? `${toolCount} tools` : '',
                          ]
                            .filter(Boolean)
                            .join(', ')}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => onSelectProject(project)}
                    className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    Configure Export
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
