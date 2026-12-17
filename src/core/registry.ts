import JSZip from 'jszip';
import type { ExporterPlugin, ImporterPlugin, ImportInspectionInput } from './plugin';
import { claudeImporter } from '../adapters/importers/claude';
import { geminiGemPackExporter } from '../adapters/exporters/geminiGemPack';
import { universalBundleExporter } from '../adapters/exporters/universalBundle';

class PluginRegistry {
  private importers = new Map<string, ImporterPlugin>();
  private exporters = new Map<string, ExporterPlugin>();

  registerImporter(plugin: ImporterPlugin): void {
    this.importers.set(plugin.id, plugin);
  }

  registerExporter(plugin: ExporterPlugin): void {
    this.exporters.set(plugin.id, plugin);
  }

  getImporters(): ImporterPlugin[] {
    return Array.from(this.importers.values());
  }

  getImporter(id: string): ImporterPlugin | undefined {
    return this.importers.get(id);
  }

  getExporters(): ExporterPlugin[] {
    return Array.from(this.exporters.values());
  }

  getExporter(id: string): ExporterPlugin | undefined {
    return this.exporters.get(id);
  }

  async detectImporter(file: File): Promise<ImporterPlugin | null> {
    const extension = file.name.includes('.')
      ? `.${file.name.split('.').pop()?.toLowerCase()}`
      : '';

    let zipEntryNames: string[] | undefined;
    let textSample: string | undefined;

    if (extension === '.zip') {
      try {
        const zip = await JSZip.loadAsync(await file.arrayBuffer());
        zipEntryNames = Object.keys(zip.files);
      } catch {
        zipEntryNames = undefined;
      }
    } else if (extension === '.json' || extension === '.md' || extension === '.txt') {
      try {
        textSample = await file.slice(0, 8192).text();
      } catch {
        textSample = undefined;
      }
    }

    const input: ImportInspectionInput = {
      file,
      extension,
      zipEntryNames,
      textSample,
    };

    for (const importer of this.importers.values()) {
      const supportedExt =
        importer.acceptedExtensions.length === 0 ||
        importer.acceptedExtensions.includes(extension);
      if (!supportedExt) continue;
      const matches = await importer.canImport(input);
      if (matches) {
        return importer;
      }
    }

    return null;
  }
}

export const pluginRegistry = new PluginRegistry();

// Default v0.1 built-in adapters
pluginRegistry.registerImporter(claudeImporter);
pluginRegistry.registerExporter(geminiGemPackExporter);
pluginRegistry.registerExporter(universalBundleExporter);
