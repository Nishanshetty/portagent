import type { UniversalProject } from '../core/schema';
import { cleanPrompt } from './cleanPrompt';

export interface HandoffOptions {
  cleanPrompt?: boolean;
  targetClient?: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function truncateText(text: string, maxLength: number): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= maxLength) return normalized;
  return normalized.slice(0, maxLength - 1).trimEnd() + '…';
}

export function generateHandoffMarkdown(
  project: UniversalProject,
  options: HandoffOptions = {}
): string {
  const targetLabel = options.targetClient || 'your target AI client';
  const promptText = options.cleanPrompt
    ? cleanPrompt(project.instructions.systemPrompt, options.targetClient).cleaned
    : project.instructions.systemPrompt;

  const lines: string[] = [
    `# Project Handoff: ${project.identity.name}`,
    '',
    `> Generated locally by portagent (UAP v${project.schemaVersion}) for migration from **${project.identity.sourceClient}** to **${targetLabel}**.`,
    '',
    '## 1. Identity & Overview',
    '',
    `- **Project Name:** ${project.identity.name}`,
    `- **Source Client:** ${project.identity.sourceClient}`,
    `- **Project ID:** \`${project.identity.id}\``,
  ];

  if (project.identity.updatedAt) {
    lines.push(`- **Last Updated:** ${project.identity.updatedAt}`);
  }
  if (project.identity.description) {
    lines.push('', project.identity.description.trim());
  }

  lines.push('', '## 2. Executive Continuity Summary', '');
  lines.push(
    project.handoff.summary ||
      `This project contains ${project.knowledge.length} knowledge document(s) and ${project.conversations.length} recorded conversation thread(s).`
  );

  if (project.handoff.keyDecisions.length > 0) {
    lines.push('', '### Key Context & Decisions');
    for (const decision of project.handoff.keyDecisions) {
      lines.push(`- ${decision}`);
    }
  }

  if (project.handoff.openQuestions.length > 0) {
    lines.push('', '### Open Threads & Next Focus');
    for (const question of project.handoff.openQuestions) {
      lines.push(`- ${question}`);
    }
  }

  lines.push('', '## 3. System Instructions Snapshot', '');
  if (promptText.trim()) {
    lines.push('```markdown', promptText.trim(), '```');
  } else {
    lines.push('_No explicit system prompt was configured in the source project._');
  }

  lines.push('', '## 4. Knowledge Inventory', '');
  if (project.knowledge.length === 0) {
    lines.push('_No knowledge documents attached._');
  } else {
    lines.push('| File | Format | Size |');
    lines.push('| ---- | ------ | ---- |');
    for (const doc of project.knowledge) {
      lines.push(`| \`${doc.filename}\` | ${doc.mimeType} | ${formatBytes(doc.sizeBytes)} |`);
    }
  }

  lines.push('', '## 5. Rules & Capabilities Inventory', '');
  const hasCapabilities =
    project.rules.length > 0 ||
    project.capabilities.mcpServers.length > 0 ||
    project.capabilities.skills.length > 0 ||
    project.capabilities.tools.length > 0;

  if (!hasCapabilities) {
    lines.push('_No custom rules, MCP servers, skills, or tool declarations found._');
  } else {
    if (project.rules.length > 0) {
      lines.push(`- **Scoped Rules (${project.rules.length}):** ${project.rules.map((r) => `\`${r.title}\`${r.glob ? ` (${r.glob})` : ''}`).join(', ')}`);
    }
    if (project.capabilities.mcpServers.length > 0) {
      lines.push(
        `- **MCP Servers (${project.capabilities.mcpServers.length}):** ${project.capabilities.mcpServers.map((s) => `\`${s.name}\``).join(', ')}`
      );
    }
    if (project.capabilities.skills.length > 0) {
      lines.push(
        `- **Skills (${project.capabilities.skills.length}):** ${project.capabilities.skills.map((s) => `\`${s.name}\``).join(', ')}`
      );
    }
    if (project.capabilities.tools.length > 0) {
      lines.push(
        `- **Tools (${project.capabilities.tools.length}):** ${project.capabilities.tools.map((t) => `\`${t.name}\``).join(', ')}`
      );
    }
  }

  lines.push('', '## 6. Recent Conversation Context', '');
  if (project.conversations.length === 0) {
    lines.push('_No prior conversation threads included._');
  } else {
    const recentThreads = project.conversations.slice(0, 3);
    for (const thread of recentThreads) {
      lines.push(`### ${thread.title || 'Untitled Thread'}`);
      const firstUser = thread.messages.find((m) => m.role === 'user');
      const lastAssistant = [...thread.messages].reverse().find((m) => m.role === 'assistant');
      lines.push(`- **Messages:** ${thread.messages.length}`);
      if (firstUser) {
        lines.push(`- **Initial Goal:** ${truncateText(firstUser.content, 220)}`);
      }
      if (lastAssistant) {
        lines.push(`- **Latest Outcome:** ${truncateText(lastAssistant.content, 260)}`);
      }
      lines.push('');
    }
  }

  lines.push('## 7. Recommended First Prompt in Target Client', '');
  lines.push('Copy and send this message in your first session after importing the project:', '');
  lines.push('```text');
  lines.push(
    project.handoff.recommendedNextPrompt ||
      `I've migrated the "${project.identity.name}" project into ${targetLabel}. Review the attached knowledge files and HANDOFF.md, confirm you understand the core guidelines and recent context, and tell me what you're ready to help with next.`
  );
  lines.push('```', '');

  return lines.join('\n');
}
