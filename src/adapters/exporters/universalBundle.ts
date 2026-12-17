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

export const universalBundleExporter: ExporterPlugin = {
  id: 'universal-bundle',
  name: 'Universal Bundle (UAP v1.0.0)',
  targetClient: 'Universal Agent Project',
  badgeLabel: 'UAP v1.0.0',
  description:
    'Lossless archival export containing canonical uap.json plus organized instructions, knowledge, capabilities, chats, and HANDOFF.md folders.',
  supports: {
    systemInstructions: true,
    knowledgeFiles: true,
    mcpServers: true,
    scopedRules: true,
    skills: true,
    conversations: true,
  },

  exportProject(project: UniversalProject, options: ExportOptions): ExportResult {
    const artifacts: ExportArtifact[] = [];
    const warnings: string[] = [];

    const cleanedResult = cleanPrompt(project.instructions.systemPrompt);
    const activeInstructions = options.cleanPrompt
      ? cleanedResult.cleaned
      : project.instructions.systemPrompt;

    // Build canonical UAP JSON copy reflecting current export choices while preserving raw prompt
    const canonicalPayload: UniversalProject = {
      ...project,
      instructions: {
        ...project.instructions,
        cleanedPrompt: cleanedResult.cleaned,
      },
      conversations: options.includeChats ? project.conversations : [],
      rawMetadata: options.includeRawMetadata === false ? undefined : project.rawMetadata,
    };

    // 1. Canonical uap.json manifest
    artifacts.push(
      makeTextArtifact(
        'uap.json',
        JSON.stringify(canonicalPayload, null, 2) + '\n',
        'application/json',
        'manifest',
        'Canonical UniversalProject v1.0.0 intermediate representation.'
      )
    );

    // 2. README.md
    const readme = [
      `# ${project.identity.name} — Universal Agent Project Bundle`,
      '',
      `- **Schema Version:** UAP v${project.schemaVersion}`,
      `- **Source Client:** ${project.identity.sourceClient}`,
      `- **Knowledge Documents:** ${project.knowledge.length}`,
      `- **MCP Servers:** ${project.capabilities.mcpServers.length}`,
      `- **Scoped Rules:** ${project.rules.length}`,
      `- **Skills:** ${project.capabilities.skills.length}`,
      `- **Conversations:** ${options.includeChats ? project.conversations.length : 0}`,
      '',
      '## Structure',
      '',
      '- `uap.json` — Complete machine-readable intermediate format',
      '- `instructions.md` — System prompt',
      '- `knowledge/` — Attached reference documents',
      '- `capabilities/` — MCP servers, scoped rules, skills, and tool configs',
      '- `chats/` — Markdown conversation archives',
      '- `HANDOFF.md` — Portable project continuity briefing',
      '',
    ].join('\n');

    artifacts.push(
      makeTextArtifact(
        'README.md',
        readme,
        'text/markdown',
        'setup',
        'Archive overview and Universal Agent Project layout.'
      )
    );

    // 3. instructions.md
    artifacts.push(
      makeTextArtifact(
        'instructions.md',
        (activeInstructions.trim() || '_No system instructions provided._') + '\n',
        'text/markdown',
        'instructions',
        options.cleanPrompt ? 'Normalized Markdown instructions' : 'Original system instructions'
      )
    );

    // 4. knowledge/
    for (const doc of project.knowledge) {
      artifacts.push(
        makeTextArtifact(
          `knowledge/${doc.filename}`,
          doc.content,
          doc.mimeType || 'text/plain',
          'knowledge',
          `Knowledge document (${doc.mimeType})`
        )
      );
    }

    // 5. capabilities/
    if (project.capabilities.mcpServers.length > 0) {
      artifacts.push(
        makeTextArtifact(
          'capabilities/mcp-servers.json',
          JSON.stringify({ mcpServers: project.capabilities.mcpServers }, null, 2) + '\n',
          'application/json',
          'capabilities',
          `${project.capabilities.mcpServers.length} MCP server configuration(s)`
        )
      );
    }

    if (project.rules.length > 0) {
      artifacts.push(
        makeTextArtifact(
          'capabilities/rules.json',
          JSON.stringify({ rules: project.rules }, null, 2) + '\n',
          'application/json',
          'capabilities',
          `${project.rules.length} scoped rule(s)`
        )
      );
    }

    if (project.capabilities.skills.length > 0) {
      artifacts.push(
        makeTextArtifact(
          'capabilities/skills.json',
          JSON.stringify({ skills: project.capabilities.skills }, null, 2) + '\n',
          'application/json',
          'capabilities',
          `${project.capabilities.skills.length} reusable skill(s)`
        )
      );
    }

    if (project.capabilities.tools.length > 0) {
      artifacts.push(
        makeTextArtifact(
          'capabilities/tools.json',
          JSON.stringify({ tools: project.capabilities.tools }, null, 2) + '\n',
          'application/json',
          'capabilities',
          `${project.capabilities.tools.length} tool declaration(s)`
        )
      );
    }

    // 6. chats/
    let exportedChats = 0;
    if (options.includeChats && project.conversations.length > 0) {
      artifacts.push(
        makeTextArtifact(
          'chats/INDEX.md',
          conversationsIndexMarkdown(project.conversations),
          'text/markdown',
          'chats',
          'Index of exported conversation threads'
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

    // 7. HANDOFF.md
    if (options.includeHandoff) {
      artifacts.push(
        makeTextArtifact(
          'HANDOFF.md',
          generateHandoffMarkdown(project, {
            cleanPrompt: options.cleanPrompt,
            targetClient: 'any UAP-compatible client',
          }),
          'text/markdown',
          'handoff',
          'Structured continuity briefing and kickoff prompt'
        )
      );
    }

    return {
      targetId: this.id,
      targetName: this.name,
      projectName: project.identity.name,
      bundleFilename: `${project.identity.slug}-uap-bundle.zip`,
      artifacts,
      warnings,
      summary: {
        totalFiles: artifacts.length,
        knowledgeFiles: project.knowledge.length,
        chatThreads: exportedChats,
        preservedFallbacks: 0,
      },
    };
  },
};
