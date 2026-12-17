import { useState } from 'react';
import { createSampleClaudeExportFile } from './adapters/importers/sampleData';
import { Dropzone } from './components/Dropzone';
import { ExportView } from './components/ExportView';
import { ProjectList } from './components/ProjectList';
import type { ImportResult } from './core/plugin';
import { pluginRegistry } from './core/registry';
import type { UniversalProject } from './core/schema';

type AppStage = 'dropzone' | 'projects' | 'export';

export default function App() {
  const [stage, setStage] = useState<AppStage>('dropzone');
  const [sourceFilename, setSourceFilename] = useState<string>('');
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [selectedProject, setSelectedProject] = useState<UniversalProject | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const importers = pluginRegistry.getImporters();
  const exporters = pluginRegistry.getExporters();

  const handleImportFile = async (file: File) => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const detected = await pluginRegistry.detectImporter(file);
      const importer = detected || importers[0];
      if (!importer) {
        throw new Error('No compatible importer plugin is registered.');
      }

      const result = await importer.importFromFile(file);
      setSourceFilename(file.name);
      setImportResult(result);
      setSelectedProject(null);
      setStage('projects');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unexpected error while parsing the uploaded archive.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLoadSampleData = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const sampleFile = await createSampleClaudeExportFile();
      await handleImportFile(sampleFile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate sample archive.';
      setErrorMessage(msg);
      setIsLoading(false);
    }
  };

  const handleSelectProject = (project: UniversalProject) => {
    setSelectedProject(project);
    setStage('export');
  };

  const handleReset = () => {
    setStage('dropzone');
    setSourceFilename('');
    setImportResult(null);
    setSelectedProject(null);
    setErrorMessage(null);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones (wordmark, single-line nav steps, 1 primary action) */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-3.5">
          <button
            type="button"
            onClick={handleReset}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            portagent
          </button>

          <nav
            aria-label="Migration workflow stages"
            className="hidden items-center gap-6 text-sm font-medium md:flex"
          >
            <button
              type="button"
              onClick={() => setStage('dropzone')}
              className={`whitespace-nowrap shrink-0 transition-colors ${
                stage === 'dropzone'
                  ? 'text-slate-900 underline decoration-blue-600 decoration-2 underline-offset-8'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              1. Import Archive
            </button>
            <button
              type="button"
              disabled={!importResult}
              onClick={() => importResult && setStage('projects')}
              className={`whitespace-nowrap shrink-0 transition-colors disabled:cursor-not-allowed disabled:text-slate-300 ${
                stage === 'projects'
                  ? 'text-slate-900 underline decoration-blue-600 decoration-2 underline-offset-8'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              2. Select Project
            </button>
            <button
              type="button"
              disabled={!selectedProject}
              onClick={() => selectedProject && setStage('export')}
              className={`whitespace-nowrap shrink-0 transition-colors disabled:cursor-not-allowed disabled:text-slate-300 ${
                stage === 'export'
                  ? 'text-slate-900 underline decoration-blue-600 decoration-2 underline-offset-8'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              3. Export Bundle
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            {stage === 'dropzone' ? (
              <button
                type="button"
                disabled={isLoading}
                onClick={handleLoadSampleData}
                className="inline-flex min-h-[36px] items-center whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                Try Sample Data
              </button>
            ) : (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[36px] items-center whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                New Migration
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {stage === 'dropzone' && (
          <Dropzone
            importers={importers}
            exporters={exporters}
            isLoading={isLoading}
            errorMessage={errorMessage}
            onFileSelected={handleImportFile}
            onLoadSampleData={handleLoadSampleData}
            onClearError={() => setErrorMessage(null)}
          />
        )}

        {stage === 'projects' && importResult && (
          <ProjectList
            filename={sourceFilename}
            importResult={importResult}
            onSelectProject={handleSelectProject}
            onBackToImport={handleReset}
          />
        )}

        {stage === 'export' && selectedProject && (
          <ExportView
            project={selectedProject}
            exporters={exporters}
            onBackToProjects={() => setStage('projects')}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4 text-xs text-slate-500">
          <span>portagent — Local-first AI project portability via UAP v1.0.0</span>
          <span>Zero server uploads · All archive parsing runs in browser memory</span>
        </div>
      </footer>
    </div>
  );
}
