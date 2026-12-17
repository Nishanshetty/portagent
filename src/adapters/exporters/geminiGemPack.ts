import type {
  ExportArtifact,
  ExporterPlugin,
  ExportOptions,
  ExportResult,
} from '../../core/plugin';
import { estimateUtf8Bytes, type UniversalProject } from '../../core/schema';
import { cleanPrompt } from '../../transformers/cleanPrompt';
import { generateHandoffMarkdown } from '../../transformers/handoff';
import {
  conversationFilename,
  conversationsIndexMarkdown,
  conversationToMarkdown,
} from '../../transformers/toMarkdown';

function makeTextArtifact(
  path: string,
  content: string,
  mimeType: string,
  category: ExportArtifact['category'],
  description?: string
): ExportArtifact {
  return {
    path,
    content,
    mimeType,
    category,
    description,
    sizeBytes: estimateUtf8Bytes(content),
  };
}

export const geminiGemPackExporter: ExporterPlugin = {
  id: 'gemini-gem-pack',
  name: 'Gemini Gem Pack',
  targetClient: 'Google Gemini Gems',
  badgeLabel: 'Gemini Gems',
  description:
    'Generates a ready-to-paste instructions.md, setup checklist, knowledge folder, conversation archive, HANDOFF.md, and explicit fallback files for unsupported capabilities.',
  supports: {
    systemInstructions: true,
    knowledgeFiles: true,
    mcpServers: false,
    scopedRules: false,
    skills: false,
    conversations: true,
  },

  exportProject(project: UniversalProject, options: ExportOptions): ExportResult {
    const artifacts: ExportArtifact[] = [];
    const warnings: string[] = [];
    let preservedFallbacks = 0;

    // 1. System Instructions (cleaned or raw)
    const promptResult = cleanPrompt(project.instructions.systemPrompt, 'Google Gemini');
    const finalInstructions = options.cleanPrompt
      ? promptResult.cleaned
      : project.instructions.systemPrompt;

    const instructionsContent = finalInstructions.trim()
      ? `${finalInstructions.trim()}\n`
      : `# ${project.identity.name}\n\n_No system instructions were configured in the source project._\n`;

    artifacts.push(
      makeTextArtifact(
        'instructions.md',
        instructionsContent,
        'text/markdown',
        'instructions',
        'Paste directly into the Gemini Gem "Instructions" field.'
      )
    );

    // 2. Knowledge Documents
    for (const doc of project.knowledge) {
      artifacts.push(
        makeTextArtifact(
          `knowledge/${doc.filename}`,
          doc.content,
          doc.mimeType || 'text/plain',
          'knowledge',
          `Source knowledge file (${doc.mimeType})`
        )
      );
    }

    if (project.knowledge.length > 10) {
      warnings.push(
        `Project contains ${project.knowledge.length} knowledge files. Gemini Gems currently support up to 10 uploaded files—consider merging related documents before uploading.`
      );
    }

    // 3. Lossy-Conversion Awareness & Fallback Preservation
    const unsupportedSummaries: string[] = [];

    if (project.capabilities.mcpServers.length > 0) {
      const count = project.capabilities.mcpServers.length;
      warnings.push(
        `Gemini Gems do not support MCP servers directly (${count} server${count === 1 ? '' : 's'} detected). Preserved verbatim in capabilities/mcp-servers.reference.json.`
      );
      artifacts.push(
        makeTextArtifact(
          'capabilities/mcp-servers.reference.json',
          JSON.stringify({ mcpServers: project.capabilities.mcpServers }, null, 2) + '\n',
          'application/json',
          'capabilities',
          'Preserved MCP server definitions not natively supported by Gemini Gems.'
        )
      );
      preservedFallbacks += 1;
      unsupportedSummaries.push(
        `- **MCP Servers (${count}):** \`capabilities/mcp-servers.reference.json\``
      );
    }

    if (project.rules.length > 0) {
      const count = project.rules.length;
      warnings.push(
        `Gemini Gems do not support file-glob scoped rules (${count} rule${count === 1 ? '' : 's'} detected). Preserved in capabilities/scoped-rules.reference.md.`
      );
      const rulesMd = [
        `# Scoped Rules Reference (${project.identity.name})`,
        '',
        '> Gemini Gems apply global instructions rather than path-scoped rules. Review these preserved rules and paste critical constraints into `instructions.md` if needed.',
        '',
        ...project.rules.flatMap((r) => [
          `## ${r.title}`,
          r.glob ? `- **Glob Pattern:** \`${r.glob}\`` : '- **Scope:** Global',
          typeof r.alwaysApply === 'boolean' ? `- **Always Apply:** ${r.alwaysApply}` : '',
          '',
          r.content.trim(),
          '',
        ]),
      ]
        .filter((line) => line !== undefined)
        .join('\n');

      artifacts.push(
        makeTextArtifact(
          'capabilities/scoped-rules.reference.md',
          rulesMd,
          'text/markdown',
          'capabilities',
          'Preserved file-glob scoped rules for manual review.'
        )
      );
      preservedFallbacks += 1;
      unsupportedSummaries.push(
        `- **Scoped Rules (${count}):** \`capabilities/scoped-rules.reference.md\``
      );
    }

    if (project.capabilities.skills.length > 0) {
      const count = project.capabilities.skills.length;
      warnings.push(
        `Gemini Gems do not support modular Agent Skills packages (${count} skill${count === 1 ? '' : 's'} detected). Preserved in capabilities/skills.reference.md.`
      );
      const skillsMd = [
        `# Preserved Agent Skills (${project.identity.name})`,
        '',
        ...project.capabilities.skills.flatMap((s) => [
          `## ${s.name}`,
          s.description ? s.description : '',
          s.triggers && s.triggers.length > 0
            ? `- **Triggers:** ${s.triggers.map((t) => `\`${t}\``).join(', ')}`
            : '',
          '',
          s.content.trim(),
          '',
        ]),
      ].join('\n');

      artifacts.push(
        makeTextArtifact(
          'capabilities/skills.reference.md',
          skillsMd,
          'text/markdown',
          'capabilities',
          'Preserved modular skill definitions.'
        )
      );
      preservedFallbacks += 1;
      unsupportedSummaries.push(
        `- **Agent Skills (${count}):** \`capabilities/skills.reference.md\``
      );
    }

    if (project.capabilities.tools.length > 0) {
      const count = project.capabilities.tools.length;
      warnings.push(
        `Source tool declarations (${count} tool${count === 1 ? '' : 's'}) require manual configuration in Gemini Extensions/Workspace settings. Preserved in capabilities/tools.reference.json.`
      );
      artifacts.push(
        makeTextArtifact(
          'capabilities/tools.reference.json',
          JSON.stringify({ tools: project.capabilities.tools }, null, 2) + '\n',
          'application/json',
          'capabilities',
          'Preserved source tool capabilities.'
        )
      );
      preservedFallbacks += 1;
      unsupportedSummaries.push(
        `- **Tool Declarations (${count}):** \`capabilities/tools.reference.json\``
      );
    }

    if (unsupportedSummaries.length > 0) {
      const summaryMd = [
        '# Unsupported Capabilities Report',
        '',
        `The following capabilities from **${project.identity.name}** (${project.identity.sourceClient}) do not have a 1:1 native equivalent in Google Gemini Gems and have been preserved verbatim for reference:`,
        '',
        ...unsupportedSummaries,
        '',
      ].join('\n');

      artifacts.push(
        makeTextArtifact(
          'capabilities/UNSUPPORTED_CAPABILITIES.md',
          summaryMd,
          'text/markdown',
          'capabilities',
          'Summary of non-native features preserved during migration.'
        )
      );
    }

    // 4. Conversation History
    let exportedChats = 0;
    if (options.includeChats && project.conversations.length > 0) {
      artifacts.push(
        makeTextArtifact(
          'chats/INDEX.md',
          conversationsIndexMarkdown(project.conversations),
          'text/markdown',
          'chats',
          'Index of all exported conversation threads.'
        )
      );

      project.conversations.forEach((conv, idx) => {
        const filename = conversationFilename(conv, idx);
        artifacts.push(
          makeTextArtifact(
            `chats/${filename}`,
            conversationToMarkdown(conv),
            'text/markdown',
            'chats',
            `${conv.messages.length} message(s)`
          )
        );
      });
      exportedChats = project.conversations.length;
    }

    // 5. Structured Handoff Briefing
    if (options.includeHandoff) {
      artifacts.push(
        makeTextArtifact(
          'HANDOFF.md',
          generateHandoffMarkdown(project, {
            cleanPrompt: options.cleanPrompt,
            targetClient: 'Google Gemini Gems',
          }),
          'text/markdown',
          'handoff',
          'Continuity briefing and kickoff prompt for your first Gem chat.'
        )
      );
    }

    // 6. README_SETUP.md (placed first in artifact order for immediate visibility)
    const setupLines = [
      `# Gemini Gem Setup Guide: ${project.identity.name}`,
      '',
      `Exported locally by **portagent** from **${project.identity.sourceClient}** using Universal Agent Project v${project.schemaVersion}.`,
      '',
      '## Step-by-Step Import into Google Gemini',
      '',
      '1. Open **Gemini** (`https://gemini.google.com`) and select **Explore Gems** → **New Gem**.',
      `2. Set the Gem name to **${project.identity.name}**.`,
      '3. Open `instructions.md` from this bundle and paste its contents into the **Instructions** box.',
      project.knowledge.length > 0
        ? `4. Upload the **${project.knowledge.length}** file(s) inside \`knowledge/\` to the Gem's **Knowledge** section.`
        : '4. No knowledge files were present in the source project (skip Knowledge upload).',
      options.includeHandoff
        ? '5. Save the Gem, start your first chat, and optionally attach `HANDOFF.md` (or paste the kickoff prompt from Section 7 of `HANDOFF.md`) to resume active context immediately.'
        : '5. Save the Gem and start a new conversation.',
      '',
      '## Bundle Contents',
      '',
      '- `instructions.md` — System prompt' +
        (options.cleanPrompt ? ' (normalized for Gemini)' : ' (raw original)'),
      `- \`knowledge/\` — ${project.knowledge.length} knowledge document(s)`,
      options.includeHandoff ? '- `HANDOFF.md` — Continuity summary & kickoff prompt' : '',
      exportedChats > 0 ? `- \`chats/\` — ${exportedChats} archived conversation thread(s)` : '',
      preservedFallbacks > 0
        ? `- \`capabilities/\` — ${preservedFallbacks} fallback reference file(s) for non-native capabilities`
        : '',
      '',
    ].filter((l) => l !== '');

    if (warnings.length > 0) {
      setupLines.push('## Migration Notes & Warnings', '');
      for (const warning of warnings) {
        setupLines.push(`- ${warning}`);
      }
      setupLines.push('');
    }

    artifacts.unshift(
      makeTextArtifact(
        'README_SETUP.md',
        setupLines.join('\n'),
        'text/markdown',
        'setup',
        'Step-by-step instructions to create this Gem in Gemini.'
      )
    );

    return {
      targetId: this.id,
      targetName: this.name,
      projectName: project.identity.name,
      bundleFilename: `${project.identity.slug}-gemini-gem-pack.zip`,
      artifacts,
      warnings,
      summary: {
        totalFiles: artifacts.length,
        knowledgeFiles: project.knowledge.length,
        chatThreads: exportedChats,
        preservedFallbacks,
      },
    };
  },
};
