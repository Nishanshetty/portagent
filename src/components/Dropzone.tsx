import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  FileArchive,
  FolderOpen,
  Lock,
  Play,
  Upload,
} from 'lucide-react';
import type { ExporterPlugin, ImporterPlugin } from '../core/plugin';

interface DropzoneProps {
  importers: ImporterPlugin[];
  exporters: ExporterPlugin[];
  isLoading: boolean;
  errorMessage: string | null;
  onFileSelected: (file: File) => void;
  onLoadSampleData: () => void;
  onClearError: () => void;
}

export const Dropzone: React.FC<DropzoneProps> = ({
  importers,
  exporters,
  isLoading,
  errorMessage,
  onFileSelected,
  onLoadSampleData,
  onClearError,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onFileSelected(file);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
    }
    e.target.value = '';
  };

  return (
    <section className="mx-auto max-w-6xl px-6 py-10">
      <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
        {/* Left Column: Primary Hero & Upload Surface */}
        <div className="flex flex-col justify-between gap-6 lg:col-span-7">
          <div className="space-y-3">
            <p className="text-xs font-medium tracking-wide text-blue-600">
              Open Intermediate Format · UAP v1.0.0
            </p>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
              Migrate AI projects across clients without vendor lock-in.
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-600">
              Drop an export archive to normalize system instructions, knowledge documents,
              capabilities, and conversation threads into a portable intermediate representation—then
              package for your target AI agent.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
            >
              <div className="flex items-start gap-3">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <div>
                  <p className="font-medium">Unable to parse archive</p>
                  <p className="mt-0.5 text-red-700">{errorMessage}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClearError}
                className="shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600"
              >
                Dismiss
              </button>
            </div>
          )}

          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className={`flex flex-1 flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50/70'
                : 'border-slate-300 bg-white hover:border-slate-400'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".zip,.json"
              onChange={handleInputChange}
              className="sr-only"
              aria-label="Upload AI project export archive"
            />

            <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700">
              {isLoading ? (
                <FileArchive className="h-5 w-5 animate-pulse text-blue-600" />
              ) : (
                <Upload className="h-5 w-5" />
              )}
            </div>

            <h2 className="text-lg font-semibold text-slate-900">
              {isLoading ? 'Inspecting archive locally…' : 'Drop your export .zip or .json here'}
            </h2>
            <p className="mt-1.5 max-w-md text-sm text-slate-500">
              Supports Claude data exports (<span className="font-mono text-xs">projects.json</span>{' '}
              &amp; <span className="font-mono text-xs">conversations.json</span>) as well as{' '}
              <span className="font-mono text-xs">uap.json</span> bundles.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={isLoading}
                onClick={() => inputRef.current?.click()}
                className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <FolderOpen className="h-4 w-4" />
                Choose Archive File
              </button>

              <button
                type="button"
                disabled={isLoading}
                onClick={onLoadSampleData}
                className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <Play className="h-4 w-4 text-blue-600" />
                Try Sample Data
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Architecture, Privacy & Registered Plugins */}
        <aside className="flex flex-col justify-between gap-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="space-y-6">
            <div className="flex items-start gap-3 border-b border-slate-200 pb-5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  100% Client-Side &amp; Zero-Trust
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  Archive decompression, prompt normalization, and bundle generation run entirely
                  in browser memory using JSZip. No files are uploaded to any server.
                </p>
              </div>
            </div>

            <div className="space-y-3 border-b border-slate-200 pb-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                  Registered Importers
                </h3>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {importers.length} active
                </span>
              </div>
              <ul className="space-y-2.5">
                {importers.map((imp) => (
                  <li key={imp.id} className="text-sm">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-slate-900">{imp.name}</span>
                      <span className="font-mono text-xs text-slate-500">
                        {imp.acceptedExtensions.join(', ')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                      {imp.description}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold tracking-wide text-slate-500">
                  Registered Target Exporters
                </h3>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  {exporters.length} active
                </span>
              </div>
              <ul className="space-y-2.5">
                {exporters.map((exp) => (
                  <li key={exp.id} className="text-sm">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium text-slate-900">{exp.name}</span>
                      <span className="text-xs text-slate-500">{exp.targetClient}</span>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                      {exp.description}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span className="font-mono">Source Export</span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-mono font-medium text-slate-900">UniversalProject</span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-mono">Target Pack</span>
          </div>
        </aside>
      </div>
    </section>
  );
};
