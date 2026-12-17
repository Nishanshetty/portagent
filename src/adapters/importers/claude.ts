import JSZip from 'jszip';
import type { ImporterPlugin, ImportInspectionInput, ImportResult } from '../../core/plugin';
import {
  UAP_SCHEMA_VERSION,
  estimateUtf8Bytes,
  slugifyProjectName,
  type AgentSkill,
  type AgentTool,
  type ConversationMessage,
  type KnowledgeDocument,
  type McpServerConfig,
  type MessageArtifact,
  type ProjectRule,
  type UniversalConversation,
  type UniversalProject,
} from '../../core/schema';
import { cleanPrompt } from '../../transformers/cleanPrompt';

interface RawClaudeDoc {
  uuid?: string;
  id?: string;
  filename?: string;
  file_name?: string;
  title?: string;
  name?: string;
  content?: string;
  text?: string;
  mime_type?: string;
  mimeType?: string;
  created_at?: string;
  updated_at?: string;
}

interface RawClaudeProject {
  uuid?: string;
  id?: string;
  name?: string;
  title?: string;
  description?: string;
  prompt_template?: string;
  custom_instructions?: string;
  instructions?: string;
  system_prompt?: string;
  model?: string;
  created_at?: string;
  updated_at?: string;
  docs?: RawClaudeDoc[];
  documents?: RawClaudeDoc[];
  files?: RawClaudeDoc[];
  knowledge?: RawClaudeDoc[];
  rules?: Array<Record<string, unknown>>;
  skills?: Array<Record<string, unknown>>;
  tools?: Array<Record<string, unknown>>;
  mcpServers?: Record<string, unknown> | Array<Record<string, unknown>>;
  mcp_servers?: Record<string, unknown> | Array<Record<string, unknown>>;
}

interface RawClaudeContentBlock {
  type?: string;
  text?: string;
  name?: string;
  input?: Record<string, unknown>;
}

interface RawClaudeMessage {
  uuid?: string;
  id?: string;
  sender?: string;
  role?: string;
  text?: string;
  content?: string | RawClaudeContentBlock[];
  created_at?: string;
  timestamp?: string;
  attachments?: Array<{
    file_name?: string;
    name?: string;
    file_type?: string;
    mime_type?: string;
    file_size?: number;
    extracted_content?: string;
  }>;
  files?: Array<{ file_name?: string; name?: string }>;
}

interface RawClaudeConversation {
  uuid?: string;
  id?: string;
  name?: string;
  title?: string;
  project_uuid?: string;
  projectId?: string;
  project?: { uuid?: string; id?: string };
  model?: string;
  created_at?: string;
  updated_at?: string;
  chat_messages?: RawClaudeMessage[];
  messages?: RawClaudeMessage[];
}

function inferMimeType(filename: string, explicitMime?: string): string {
  if (explicitMime && explicitMime.trim()) return explicitMime;
  const lower = filename.toLowerCase();
  if (lower.endsWith('.md') || lower.endsWith('.markdown')) return 'text/markdown';
  if (lower.endsWith('.json')) return 'application/json';
  if (lower.endsWith('.yaml') || lower.endsWith('.yml')) return 'application/yaml';
  if (lower.endsWith('.csv')) return 'text/csv';
  if (lower.endsWith('.ts') || lower.endsWith('.tsx')) return 'text/typescript';
  if (lower.endsWith('.js') || lower.endsWith('.jsx')) return 'text/javascript';
  if (lower.endsWith('.py')) return 'text/x-python';
  if (lower.endsWith('.sql')) return 'application/sql';
  if (lower.endsWith('.html')) return 'text/html';
  return 'text/plain';
}

function extractMessageTextAndArtifacts(rawMsg: RawClaudeMessage): {
  text: string;
  artifacts: MessageArtifact[];
} {
  const artifacts: MessageArtifact[] = [];
  let text = '';

  if (typeof rawMsg.text === 'string' && rawMsg.text.trim()) {
    text = rawMsg.text;
  } else if (typeof rawMsg.content === 'string') {
    text = rawMsg.content;
  } else if (Array.isArray(rawMsg.content)) {
    const parts: string[] = [];
    for (const block of rawMsg.content) {
      if (block.type === 'text' && typeof block.text === 'string') {
        parts.push(block.text);
      } else if (block.type === 'tool_use' && block.name === 'artifacts' && block.input) {
        const title = String(block.input.title || block.input.id || 'Artifact');
        const content = String(block.input.content || '');
        const language = block.input.language ? String(block.input.language) : undefined;
        const type = block.input.type ? String(block.input.type) : undefined;
        if (content) {
          artifacts.push({ title, content, language, type });
        }
      }
    }
    text = parts.join('\n\n');
  }

  // Also parse inline <antArtifact ...>...</antArtifact> blocks if present in text
  const antArtifactRegex = /<antArtifact([^>]*)>([\s\S]*?)<\/antArtifact>/gi;
  text = text.replace(antArtifactRegex, (_match, attrString: string, body: string) => {
    const titleMatch = attrString.match(/title=["']([^"']+)["']/i);
    const typeMatch = attrString.match(/type=["']([^"']+)["']/i);
    const langMatch = attrString.match(/language=["']([^"']+)["']/i);
    const title = titleMatch ? titleMatch[1] : 'Artifact';
    artifacts.push({
      title,
      type: typeMatch?.[1],
      language: langMatch?.[1],
      content: body.trim(),
    });
    return `\n\n[Embedded Artifact: ${title}]\n\n`;
  });

  return { text: text.trim(), artifacts };
}

function normalizeRole(sender?: string): 'user' | 'assistant' | 'system' | 'tool' {
  const s = (sender || '').toLowerCase();
  if (s === 'human' || s === 'user') return 'user';
  if (s === 'assistant' || s === 'claude' || s === 'model') return 'assistant';
  if (s === 'system') return 'system';
  if (s === 'tool') return 'tool';
  return 'user';
}

function normalizeMcpServers(
  raw: RawClaudeProject['mcpServers'] | RawClaudeProject['mcp_servers']
): McpServerConfig[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.map((entry, idx) => ({
      name: String(entry.name || `mcp-server-${idx + 1}`),
      transport: entry.url ? 'sse' : 'stdio',
      command: entry.command ? String(entry.command) : undefined,
      args: Array.isArray(entry.args) ? entry.args.map(String) : undefined,
      url: entry.url ? String(entry.url) : undefined,
      env:
        entry.env && typeof entry.env === 'object'
          ? Object.fromEntries(Object.entries(entry.env).map(([k, v]) => [k, String(v)]))
          : undefined,
      description: entry.description ? String(entry.description) : undefined,
    }));
  }
  if (typeof raw === 'object') {
    return Object.entries(raw).map(([name, cfg]) => {
      const entry = (cfg && typeof cfg === 'object' ? cfg : {}) as Record<string, unknown>;
      return {
        name,
        transport: entry.url ? 'sse' : 'stdio',
        command: entry.command ? String(entry.command) : undefined,
        args: Array.isArray(entry.args) ? entry.args.map(String) : undefined,
        url: entry.url ? String(entry.url) : undefined,
        env:
          entry.env && typeof entry.env === 'object'
            ? Object.fromEntries(Object.entries(entry.env).map(([k, v]) => [k, String(v)]))
            : undefined,
        description: entry.description ? String(entry.description) : undefined,
      };
    });
  }
  return [];
}

function normalizeRules(rawRules?: Array<Record<string, unknown>>): ProjectRule[] {
  if (!Array.isArray(rawRules)) return [];
  return rawRules.map((r, idx) => ({
    id: String(r.id || `rule-${idx + 1}`),
    title: String(r.title || r.name || `Rule ${idx + 1}`),
    scope: r.scope ? String(r.scope) : undefined,
    glob: r.glob ? String(r.glob) : undefined,
    alwaysApply: typeof r.alwaysApply === 'boolean' ? r.alwaysApply : undefined,
    content: String(r.content || r.body || ''),
  }));
}

function normalizeSkills(rawSkills?: Array<Record<string, unknown>>): AgentSkill[] {
  if (!Array.isArray(rawSkills)) return [];
  return rawSkills.map((s, idx) => ({
    id: String(s.id || `skill-${idx + 1}`),
    name: String(s.name || `skill-${idx + 1}`),
    description: s.description ? String(s.description) : undefined,
    triggers: Array.isArray(s.triggers) ? s.triggers.map(String) : undefined,
    content: String(s.content || s.instructions || ''),
  }));
}

function normalizeTools(rawTools?: Array<Record<string, unknown>>): AgentTool[] {
  if (!Array.isArray(rawTools)) return [];
  return rawTools.map((t, idx) => ({
    name: String(t.name || `tool-${idx + 1}`),
    description: t.description ? String(t.description) : undefined,
    enabled: typeof t.enabled === 'boolean' ? t.enabled : true,
    config: t.config && typeof t.config === 'object' ? (t.config as Record<string, unknown>) : undefined,
  }));
}

function normalizeKnowledgeDocs(rawProject: RawClaudeProject): KnowledgeDocument[] {
  const candidates =
    rawProject.docs || rawProject.documents || rawProject.knowledge || rawProject.files || [];
  if (!Array.isArray(candidates)) return [];

  return candidates.map((doc, idx) => {
    const filename =
      doc.filename || doc.file_name || doc.title || doc.name || `document-${idx + 1}.md`;
    const content = typeof doc.content === 'string' ? doc.content : typeof doc.text === 'string' ? doc.text : '';
    const mimeType = inferMimeType(filename, doc.mime_type || doc.mimeType);
    return {
      id: doc.uuid || doc.id || `doc-${idx + 1}`,
      filename,
      path: `knowledge/${filename}`,
      mimeType,
      content,
      sizeBytes: estimateUtf8Bytes(content),
      source: 'claude-project-doc',
      updatedAt: doc.updated_at || doc.created_at,
    };
  });
}

function normalizeConversation(raw: RawClaudeConversation, idx: number): UniversalConversation {
  const rawMessages = raw.chat_messages || raw.messages || [];
  const messages: ConversationMessage[] = rawMessages.map((msg, msgIdx) => {
    const { text, artifacts } = extractMessageTextAndArtifacts(msg);
    const attachments = (msg.attachments || []).map((att) => ({
      name: att.file_name || att.name || 'attachment',
      mimeType: att.file_type || att.mime_type,
      sizeBytes: att.file_size,
      content: att.extracted_content,
    }));

    return {
      id: msg.uuid || msg.id || `msg-${msgIdx + 1}`,
      role: normalizeRole(msg.sender || msg.role),
      content: text,
      timestamp: msg.created_at || msg.timestamp,
      attachments: attachments.length > 0 ? attachments : undefined,
      artifacts: artifacts.length > 0 ? artifacts : undefined,
    };
  });

  return {
    id: raw.uuid || raw.id || `conv-${idx + 1}`,
    title: raw.name || raw.title || `Conversation ${idx + 1}`,
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    model: raw.model,
    messages,
  };
}

function buildAutoHandoff(
  name: string,
  description: string,
  knowledge: KnowledgeDocument[],
  conversations: UniversalConversation[],
  mcpCount: number,
  ruleCount: number
) {
  const keyDecisions: string[] = [];
  if (knowledge.length > 0) {
    keyDecisions.push(
      `Carries ${knowledge.length} reference document(s): ${knowledge
        .slice(0, 4)
        .map((k) => k.filename)
        .join(', ')}${knowledge.length > 4 ? '…' : ''}.`
    );
  }
  if (conversations.length > 0) {
    keyDecisions.push(
      `Includes ${conversations.length} prior conversation thread(s), most recently "${conversations[0].title}".`
    );
  }
  if (mcpCount > 0 || ruleCount > 0) {
    keyDecisions.push(
      `Uses ${mcpCount} MCP server integration(s) and ${ruleCount} scoped rule(s) preserved in capability references.`
    );
  }

  const openQuestions: string[] = [];
  const latestConv = conversations[0];
  if (latestConv && latestConv.messages.length > 0) {
    const lastUserMsg = [...latestConv.messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      const preview = lastUserMsg.content.replace(/\s+/g, ' ').trim().slice(0, 140);
      openQuestions.push(`Latest active focus from "${latestConv.title}": "${preview}${lastUserMsg.content.length > 140 ? '…' : ''}"`);
    }
  }

  return {
    summary:
      description ||
      `Migrated "${name}" workspace containing ${knowledge.length} knowledge document(s) and ${conversations.length} conversation thread(s).`,
    keyDecisions,
    openQuestions,
    recommendedNextPrompt: `Review the project instructions, attached knowledge files, and HANDOFF.md for "${name}". Confirm the key constraints and let me know what you need to continue our latest work.`,
  };
}

async function tryReadJsonEntry<T>(zip: JSZip, matcher: (path: string) => boolean): Promise<T | null> {
  const entry = Object.values(zip.files).find((f) => !f.dir && matcher(f.name));
  if (!entry) return null;
  try {
    const text = await entry.async('string');
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const claudeImporter: ImporterPlugin = {
  id: 'claude-export',
  name: 'Claude Projects & Chats',
  sourceClient: 'Claude',
  description: 'Parses official Claude data export .zip archives (projects.json, conversations.json, knowledge docs) or direct JSON files.',
  acceptedExtensions: ['.zip', '.json'],

  async canImport(input: ImportInspectionInput): Promise<boolean> {
    if (input.extension === '.zip' && input.zipEntryNames) {
      const lowerNames = input.zipEntryNames.map((n) => n.toLowerCase());
      return lowerNames.some(
        (n) =>
          n.endsWith('projects.json') ||
          n.endsWith('conversations.json') ||
          n.endsWith('uap.json') ||
          n.includes('claude')
      );
    }
    if (input.extension === '.json' && input.textSample) {
      const sample = input.textSample.trim();
      return (
        sample.includes('prompt_template') ||
        sample.includes('chat_messages') ||
        sample.includes('schemaVersion') ||
        sample.includes('custom_instructions')
      );
    }
    return input.extension === '.zip';
  },

  async importFromFile(file: File): Promise<ImportResult> {
    const warnings: string[] = [];
    const lowerName = file.name.toLowerCase();

    // Direct JSON fallback (single projects.json or uap.json)
    if (lowerName.endsWith('.json')) {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText);

      // Check if it's already a canonical UniversalProject JSON
      if (parsed && typeof parsed === 'object' && parsed.schemaVersion && parsed.identity) {
        const uap = parsed as UniversalProject;
        return {
          importerId: this.id,
          sourceClient: uap.identity.sourceClient || 'UAP JSON',
          projects: [uap],
          warnings,
          stats: {
            filesScanned: 1,
            projectsDetected: 1,
            conversationsLinked: uap.conversations?.length || 0,
            knowledgeFilesParsed: uap.knowledge?.length || 0,
          },
        };
      }

      const rawProjects: RawClaudeProject[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.projects)
          ? parsed.projects
          : [parsed];

      const projects = rawProjects.map((rp, idx) => mapRawProject(rp, [], idx));
      return {
        importerId: this.id,
        sourceClient: 'Claude',
        projects,
        warnings,
        stats: {
          filesScanned: 1,
          projectsDetected: projects.length,
          conversationsLinked: 0,
          knowledgeFilesParsed: projects.reduce((acc, p) => acc + p.knowledge.length, 0),
        },
      };
    }

    // Standard .zip archive parsing via JSZip
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const allEntries = Object.values(zip.files).filter((f) => !f.dir && !f.name.startsWith('__MACOSX/'));

    // Check if archive contains canonical uap.json
    const uapData = await tryReadJsonEntry<UniversalProject>(zip, (p) => /(^|\/)uap\.json$/i.test(p));
    if (uapData && uapData.identity) {
      return {
        importerId: this.id,
        sourceClient: uapData.identity.sourceClient || 'UAP Bundle',
        projects: [uapData],
        warnings,
        stats: {
          filesScanned: allEntries.length,
          projectsDetected: 1,
          conversationsLinked: uapData.conversations?.length || 0,
          knowledgeFilesParsed: uapData.knowledge?.length || 0,
        },
      };
    }

    const rawProjectsData = await tryReadJsonEntry<unknown>(zip, (p) => /(^|\/)projects\.json$/i.test(p));
    const rawConversationsData = await tryReadJsonEntry<unknown>(zip, (p) => /(^|\/)conversations\.json$/i.test(p));

    // Optional Claude Code / extended archive files (.mcp.json, rules/*.md)
    const rootMcpJson = await tryReadJsonEntry<Record<string, unknown>>(zip, (p) =>
      /(^|\/)\.mcp\.json$/i.test(p)
    );

    const rawProjects: RawClaudeProject[] = Array.isArray(rawProjectsData)
      ? (rawProjectsData as RawClaudeProject[])
      : rawProjectsData && typeof rawProjectsData === 'object' && Array.isArray((rawProjectsData as { projects?: unknown }).projects)
        ? ((rawProjectsData as { projects: RawClaudeProject[] }).projects)
        : [];

    const rawConversations: RawClaudeConversation[] = Array.isArray(rawConversationsData)
      ? (rawConversationsData as RawClaudeConversation[])
      : rawConversationsData &&
          typeof rawConversationsData === 'object' &&
          Array.isArray((rawConversationsData as { conversations?: unknown }).conversations)
        ? ((rawConversationsData as { conversations: RawClaudeConversation[] }).conversations)
        : [];

    // Group conversations by project_uuid
    const convByProject = new Map<string, UniversalConversation[]>();
    const orphanConversations: UniversalConversation[] = [];

    rawConversations.forEach((rawConv, idx) => {
      const normalized = normalizeConversation(rawConv, idx);
      const projId = rawConv.project_uuid || rawConv.projectId || rawConv.project?.uuid || rawConv.project?.id;
      if (projId) {
        const list = convByProject.get(projId) || [];
        list.push(normalized);
        convByProject.set(projId, list);
      } else {
        orphanConversations.push(normalized);
      }
    });

    const projects: UniversalProject[] = [];
    const matchedConvIds = new Set<string>();

    rawProjects.forEach((rp, idx) => {
      const projId = rp.uuid || rp.id || `claude-proj-${idx + 1}`;
      const linkedConvs = convByProject.get(projId) || [];
      linkedConvs.forEach((c) => matchedConvIds.add(c.id));

      const project = mapRawProject(rp, linkedConvs, idx);

      // Merge top-level .mcp.json if single project or matching
      if (rootMcpJson && idx === 0 && project.capabilities.mcpServers.length === 0) {
        const servers = normalizeMcpServers(
          (rootMcpJson.mcpServers as Record<string, unknown>) || rootMcpJson
        );
        project.capabilities.mcpServers.push(...servers);
      }

      projects.push(project);
    });

    // Collect unmatched project conversations + orphan conversations
    const unmatchedFromProjects: UniversalConversation[] = [];
    for (const [, convs] of convByProject.entries()) {
      for (const c of convs) {
        if (!matchedConvIds.has(c.id)) {
          unmatchedFromProjects.push(c);
        }
      }
    }

    const unassigned = [...unmatchedFromProjects, ...orphanConversations];

    if (projects.length === 0 && unassigned.length > 0) {
      warnings.push(
        `No projects.json found in archive. Grouped ${unassigned.length} conversation thread(s) into a synthetic workspace.`
      );
      projects.push({
        schemaVersion: UAP_SCHEMA_VERSION,
        identity: {
          id: 'claude-imported-conversations',
          name: 'Imported Claude Conversations',
          slug: 'imported-claude-conversations',
          description: 'Conversations imported from a Claude export archive without a projects.json manifest.',
          sourceClient: 'Claude',
          updatedAt: new Date().toISOString(),
        },
        instructions: {
          systemPrompt: '',
          cleanedPrompt: '',
        },
        rules: [],
        knowledge: [],
        capabilities: { mcpServers: [], skills: [], tools: [] },
        conversations: unassigned,
        handoff: buildAutoHandoff(
          'Imported Claude Conversations',
          'Conversations imported from Claude without project definitions.',
          [],
          unassigned,
          0,
          0
        ),
      });
    } else if (unassigned.length > 0) {
      warnings.push(
        `${unassigned.length} standalone conversation thread(s) had no project_uuid and were placed in "Standalone Claude Chats".`
      );
      projects.push({
        schemaVersion: UAP_SCHEMA_VERSION,
        identity: {
          id: 'claude-standalone-chats',
          name: 'Standalone Claude Chats',
          slug: 'standalone-claude-chats',
          description: 'Unassigned conversations from the Claude export archive not linked to a specific Project.',
          sourceClient: 'Claude',
          updatedAt: new Date().toISOString(),
        },
        instructions: { systemPrompt: '', cleanedPrompt: '' },
        rules: [],
        knowledge: [],
        capabilities: { mcpServers: [], skills: [], tools: [] },
        conversations: unassigned,
        handoff: buildAutoHandoff(
          'Standalone Claude Chats',
          'Conversations not assigned to a Claude Project.',
          [],
          unassigned,
          0,
          0
        ),
      });
    }

    if (projects.length === 0) {
      // Last-resort check: standalone markdown/text knowledge files inside zip
      const textEntries = allEntries.filter((e) =>
        /\.(md|txt|json|yaml|yml|csv|ts|py)$/i.test(e.name)
      );
      if (textEntries.length > 0) {
        const docs: KnowledgeDocument[] = [];
        for (let i = 0; i < textEntries.length; i++) {
          const entry = textEntries[i];
          const content = await entry.async('string');
          const filename = entry.name.split('/').pop() || entry.name;
          docs.push({
            id: `zip-doc-${i + 1}`,
            filename,
            path: `knowledge/${filename}`,
            mimeType: inferMimeType(filename),
            content,
            sizeBytes: estimateUtf8Bytes(content),
            source: 'archive-file',
          });
        }
        warnings.push(
          `Archive did not contain Claude projects.json; imported ${docs.length} standalone text/document file(s) as a new project.`
        );
        const baseName = file.name.replace(/\.zip$/i, '');
        projects.push({
          schemaVersion: UAP_SCHEMA_VERSION,
          identity: {
            id: slugifyProjectName(baseName),
            name: baseName,
            slug: slugifyProjectName(baseName),
            description: 'Imported from standalone files inside archive.',
            sourceClient: 'Archive',
          },
          instructions: { systemPrompt: '', cleanedPrompt: '' },
          rules: [],
          knowledge: docs,
          capabilities: { mcpServers: [], skills: [], tools: [] },
          conversations: [],
          handoff: buildAutoHandoff(baseName, '', docs, [], 0, 0),
        });
      } else {
        throw new Error(
          'No projects.json, conversations.json, or readable project documents were found in this archive.'
        );
      }
    }

    const totalConvs = projects.reduce((sum, p) => sum + p.conversations.length, 0);
    const totalKnowledge = projects.reduce((sum, p) => sum + p.knowledge.length, 0);

    return {
      importerId: this.id,
      sourceClient: 'Claude',
      projects,
      warnings,
      stats: {
        filesScanned: allEntries.length,
        projectsDetected: projects.length,
        conversationsLinked: totalConvs,
        knowledgeFilesParsed: totalKnowledge,
      },
    };
  },
};

function mapRawProject(
  rp: RawClaudeProject,
  conversations: UniversalConversation[],
  idx: number
): UniversalProject {
  const name = rp.name || rp.title || `Claude Project ${idx + 1}`;
  const description = (rp.description || '').trim();
  const rawSystemPrompt =
    rp.prompt_template || rp.custom_instructions || rp.instructions || rp.system_prompt || '';
  const knowledge = normalizeKnowledgeDocs(rp);
  const mcpServers = normalizeMcpServers(rp.mcpServers || rp.mcp_servers);
  const rules = normalizeRules(rp.rules);
  const skills = normalizeSkills(rp.skills);
  const tools = normalizeTools(rp.tools);
  const cleaned = cleanPrompt(rawSystemPrompt).cleaned;

  return {
    schemaVersion: UAP_SCHEMA_VERSION,
    identity: {
      id: rp.uuid || rp.id || `claude-proj-${idx + 1}`,
      name,
      slug: slugifyProjectName(name, `project-${idx + 1}`),
      description,
      sourceClient: 'Claude',
      createdAt: rp.created_at,
      updatedAt: rp.updated_at,
    },
    instructions: {
      systemPrompt: rawSystemPrompt,
      cleanedPrompt: cleaned,
      modelPreference: rp.model,
    },
    rules,
    knowledge,
    capabilities: {
      mcpServers,
      skills,
      tools,
    },
    conversations,
    handoff: buildAutoHandoff(
      name,
      description,
      knowledge,
      conversations,
      mcpServers.length,
      rules.length
    ),
    rawMetadata: {
      originalUuid: rp.uuid || rp.id,
      hasPromptTemplate: Boolean(rp.prompt_template),
    },
  };
}
