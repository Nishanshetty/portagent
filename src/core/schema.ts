/**
 * Canonical Universal Agent Project (UAP) Intermediate Representation v1.0.0
 *
 * Every importer normalizes vendor-specific exports into UniversalProject[].
 * Every exporter consumes a single UniversalProject and produces target artifacts.
 */

export const UAP_SCHEMA_VERSION = '1.0.0' as const;

export interface ProjectIdentity {
  id: string;
  name: string;
  slug: string;
  description: string;
  sourceClient: string;
  sourceVersion?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProjectInstructions {
  systemPrompt: string;
  cleanedPrompt?: string;
  modelPreference?: string;
  temperature?: number;
}

export interface ProjectRule {
  id: string;
  title: string;
  scope?: string;
  glob?: string;
  alwaysApply?: boolean;
  content: string;
}

export interface KnowledgeDocument {
  id: string;
  filename: string;
  path: string;
  mimeType: string;
  content: string;
  sizeBytes: number;
  isBinary?: boolean;
  base64Content?: string;
  source?: string;
  updatedAt?: string;
}

export interface McpServerConfig {
  name: string;
  transport?: 'stdio' | 'sse' | 'http';
  command?: string;
  args?: string[];
  url?: string;
  env?: Record<string, string>;
  description?: string;
}

export interface AgentSkill {
  id: string;
  name: string;
  description?: string;
  triggers?: string[];
  content: string;
}

export interface AgentTool {
  name: string;
  description?: string;
  enabled: boolean;
  config?: Record<string, unknown>;
}

export interface ProjectCapabilities {
  mcpServers: McpServerConfig[];
  skills: AgentSkill[];
  tools: AgentTool[];
}

export interface MessageAttachment {
  name: string;
  mimeType?: string;
  sizeBytes?: number;
  content?: string;
}

export interface MessageArtifact {
  id?: string;
  title: string;
  type?: string;
  language?: string;
  content: string;
}

export interface ConversationMessage {
  id: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  timestamp?: string;
  attachments?: MessageAttachment[];
  artifacts?: MessageArtifact[];
}

export interface UniversalConversation {
  id: string;
  title: string;
  createdAt?: string;
  updatedAt?: string;
  model?: string;
  messages: ConversationMessage[];
}

export interface ProjectHandoff {
  summary: string;
  keyDecisions: string[];
  openQuestions: string[];
  recommendedNextPrompt: string;
}

export interface UniversalProject {
  schemaVersion: typeof UAP_SCHEMA_VERSION;
  identity: ProjectIdentity;
  instructions: ProjectInstructions;
  rules: ProjectRule[];
  knowledge: KnowledgeDocument[];
  capabilities: ProjectCapabilities;
  conversations: UniversalConversation[];
  handoff: ProjectHandoff;
  rawMetadata?: Record<string, unknown>;
}

export function slugifyProjectName(input: string, fallback = 'untitled-project'): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || fallback;
}

export function estimateUtf8Bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}
