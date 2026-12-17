import type { UniversalConversation } from '../core/schema';
import { slugifyProjectName } from '../core/schema';

export interface ConversationMarkdownOptions {
  includeTimestamps?: boolean;
  includeArtifacts?: boolean;
}

const ROLE_LABELS: Record<string, string> = {
  user: 'User',
  assistant: 'Assistant',
  system: 'System',
  tool: 'Tool Output',
};

export function conversationFilename(conv: UniversalConversation, index: number): string {
  const padded = String(index + 1).padStart(2, '0');
  const slug = slugifyProjectName(conv.title || `thread-${index + 1}`, `thread-${index + 1}`);
  return `${padded}-${slug.slice(0, 60)}.md`;
}

export function conversationToMarkdown(
  conv: UniversalConversation,
  options: ConversationMarkdownOptions = {}
): string {
  const { includeTimestamps = true, includeArtifacts = true } = options;

  const lines: string[] = [
    `# ${conv.title || 'Untitled Conversation'}`,
    '',
    `- **Thread ID:** \`${conv.id}\``,
  ];

  if (conv.createdAt) {
    lines.push(`- **Created:** ${conv.createdAt}`);
  }
  if (conv.updatedAt) {
    lines.push(`- **Updated:** ${conv.updatedAt}`);
  }
  if (conv.model) {
    lines.push(`- **Model:** ${conv.model}`);
  }
  lines.push(`- **Messages:** ${conv.messages.length}`);
  lines.push('', '---', '');

  for (const msg of conv.messages) {
    const roleLabel = ROLE_LABELS[msg.role] ?? msg.role;
    const timestampSuffix = includeTimestamps && msg.timestamp ? ` _(${msg.timestamp})_` : '';
    lines.push(`### ${roleLabel}${timestampSuffix}`, '');

    if (msg.content.trim()) {
      lines.push(msg.content.trim(), '');
    }

    if (msg.attachments && msg.attachments.length > 0) {
      lines.push('**Attachments:**');
      for (const att of msg.attachments) {
        lines.push(`- \`${att.name}\`${att.mimeType ? ` (${att.mimeType})` : ''}`);
      }
      lines.push('');
    }

    if (includeArtifacts && msg.artifacts && msg.artifacts.length > 0) {
      for (const artifact of msg.artifacts) {
        const lang = artifact.language || '';
        lines.push(`#### Artifact: ${artifact.title || 'Untitled'}`);
        if (artifact.type) {
          lines.push(`_Type: ${artifact.type}_`);
        }
        lines.push('', `\`\`\`${lang}`, artifact.content.trim(), '```', '');
      }
    }

    lines.push('---', '');
  }

  return lines.join('\n').trim() + '\n';
}

export function conversationsIndexMarkdown(conversations: UniversalConversation[]): string {
  const lines: string[] = [
    '# Conversation Threads Index',
    '',
    `Total exported threads: **${conversations.length}**`,
    '',
    '| # | Title | Messages | Updated | File |',
    '| - | ----- | -------- | ------- | ---- |',
  ];

  conversations.forEach((conv, index) => {
    const filename = conversationFilename(conv, index);
    const safeTitle = (conv.title || 'Untitled Conversation').replace(/\|/g, '\\|');
    const updated = conv.updatedAt ? conv.updatedAt.slice(0, 10) : '—';
    lines.push(`| ${index + 1} | ${safeTitle} | ${conv.messages.length} | ${updated} | \`${filename}\` |`);
  });

  lines.push('');
  return lines.join('\n');
}
