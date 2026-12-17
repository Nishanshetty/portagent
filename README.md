# portagent

**portagent** is an open-source, 100% client-side portability layer ("Pandoc for AI Agents & Projects") that migrates AI agent projects between platforms via a single open, vendor-neutral intermediate representation (**Universal Agent Project — UAP v1.0.0**).

Everything runs locally in the browser using `JSZip`—no backend, no authentication, no external API calls, and zero user data leaving your machine.

## Key Principles

- **Local-First & Zero-Trust:** Archive extraction, prompt normalization, Markdown conversion, and target bundle packaging run entirely in browser memory.
- **Core IR First (No N×N Converters):** Importers normalize vendor-specific exports into a canonical `UniversalProject[]` schema (`src/core/schema.ts`). Exporters consume a `UniversalProject` and emit target-specific artifacts.
- **Graceful / Lossy-Conversion Awareness:** When a target client lacks native support for a capability (such as MCP servers, path-scoped rules, or reusable skills), exporters return explicit `warnings: string[]` and preserve unsupported fields in fallback reference files rather than silently dropping data.
- **Instant Demo:** Click **Try Sample Data** to generate a realistic synthetic Claude export `.zip` in-memory and walk through the full migration pipeline immediately.

## Included in v0.1

- **Importers**
  - **Claude Projects & Chats (`src/adapters/importers/claude.ts`):** Defensively parses Claude `.zip` archives (`projects.json`, `conversations.json`, knowledge docs, optional `.mcp.json`) as well as direct JSON / `uap.json` files.
- **Exporters**
  - **Gemini Gem Pack (`src/adapters/exporters/geminiGemPack.ts`):** Outputs `README_SETUP.md`, normalized `instructions.md`, `HANDOFF.md`, `knowledge/`, `chats/`, and `capabilities/*.reference.*` fallbacks with compatibility warnings.
  - **Universal Bundle (`src/adapters/exporters/universalBundle.ts`):** Lossless archival export containing canonical `uap.json`, `README.md`, `instructions.md`, `knowledge/`, `capabilities/`, `chats/`, and `HANDOFF.md`.

## Architecture

```text
src/
  core/
    schema.ts          # Canonical UniversalProject v1.0.0 intermediate representation
    plugin.ts          # ImporterPlugin, ExporterPlugin, ExportResult interfaces
    registry.ts        # Central plugin registry & file auto-detection
  adapters/
    importers/
      claude.ts        # Claude export .zip / .json importer
      sampleData.ts    # Synthetic Claude archive generator for instant demo
    exporters/
      geminiGemPack.ts # Google Gemini Gems exporter with fallback preservation
      universalBundle.ts # Lossless UAP v1.0.0 bundle exporter
  transformers/
    cleanPrompt.ts     # Strips/converts vendor XML tags & phrasing to portable Markdown
    toMarkdown.ts      # Converts conversation threads & artifacts to Markdown
    handoff.ts         # Generates structured HANDOFF.md continuity briefings
  components/
    Dropzone.tsx       # Drag-and-drop uploader, dynamic adapter list, sample data trigger
    ProjectList.tsx    # Normalized project inspector, metrics, and search filter
    ExportView.tsx     # Dynamic target selector, warning banners, preview tabs, Copy & ZIP download
```

## Adding a New Client Adapter

Contributors can add a new importer or exporter (e.g., ChatGPT, Cursor, Claude Code, `AGENTS.md`, OpenWebUI) with a single adapter file and zero UI rewrites:

1. Implement `ImporterPlugin` or `ExporterPlugin` from `src/core/plugin.ts`.
2. Register the plugin in `src/core/registry.ts` via `pluginRegistry.registerImporter(...)` or `pluginRegistry.registerExporter(...)`.

The `Dropzone` adapter list and `ExportView` target selector populate dynamically from `pluginRegistry`.

## Local Development

```bash
npm install
npm run dev
```

Build a static production bundle (ready for GitHub Pages, Vercel, or Cloudflare Pages):

```bash
npm run build
```
