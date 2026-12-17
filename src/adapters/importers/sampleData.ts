import JSZip from 'jszip';

export async function createSampleClaudeExportFile(): Promise<File> {
  const zip = new JSZip();

  const projects = [
    {
      uuid: 'proj-meridian-api-001',
      name: 'Meridian API Architecture & Security Reviewer',
      description:
        'Principal backend architect and security reviewer for Meridian Payments REST + Postgres services. Audits endpoint specs, RLS policies, and auth threat models.',
      created_at: '2026-09-14T10:22:00Z',
      updated_at: '2026-12-12T17:45:00Z',
      model: 'claude-sonnet-4-5',
      prompt_template: `<anthropic_thinking_mode>high</anthropic_thinking_mode>
<role>
You are Claude, acting as Principal Backend Architect and Application Security Reviewer for Meridian Payments.
</role>

<claude_context>
Always reference the attached Claude Project knowledge files before proposing schema or API changes. Prioritize strict multi-tenant isolation via PostgreSQL Row-Level Security (RLS).
</claude_context>

<instructions>
1. Audit every endpoint proposal against the OpenAPI 3.1 contract in \`openapi-v3-spec.yaml\`.
2. Verify JWT claims, idempotency keys, and rate-limiting headers against \`auth-threat-model.md\`.
3. Whenever outputting multi-file patches, SQL migrations, or architecture diagrams, create an Artifact in Claude's Artifacts panel with a descriptive title.
</instructions>

<constraints>
- Never suggest disabling RLS or bypassing tenant_id session variables.
- Flag any N+1 query patterns or unindexed foreign keys immediately.
- Present severity ratings using CRITICAL, HIGH, MEDIUM, or LOW.
</constraints>`,
      docs: [
        {
          uuid: 'doc-openapi-01',
          filename: 'openapi-v3-spec.yaml',
          created_at: '2026-09-14T10:30:00Z',
          content: `openapi: 3.1.0
info:
  title: Meridian Ledger Core API
  version: 2.4.0
servers:
  - url: https://api.meridian.example/v2
paths:
  /transfers:
    post:
      summary: Create idempotent ledger transfer
      parameters:
        - name: Idempotency-Key
          in: header
          required: true
          schema:
            type: string
            format: uuid
      responses:
        '201':
          description: Transfer committed
        '409':
          description: Idempotency key conflict
  /accounts/{accountId}/statements:
    get:
      summary: List paginated monthly statements
      responses:
        '200':
          description: Statement list returned`,
        },
        {
          uuid: 'doc-threat-02',
          filename: 'auth-threat-model.md',
          created_at: '2026-10-02T14:15:00Z',
          content: `# Meridian Auth Threat Model

## Token Boundaries
- External gateway validates ES256 JWTs issued by the identity broker.
- Internal services receive signed service assertions with \`tenant_id\`, \`actor_id\`, and \`scopes\`.

## Required Controls
1. All mutating endpoints require an \`Idempotency-Key\` header stored with a 24h TTL.
2. Webhook receivers must verify HMAC-SHA256 signatures with constant-time comparison and 5-minute replay windows.
3. Privileged ledger adjustments require dual-control approval tokens.`,
        },
        {
          uuid: 'doc-rls-03',
          filename: 'postgres-rls-patterns.md',
          created_at: '2026-11-01T09:00:00Z',
          content: `# PostgreSQL RLS Standard Patterns

\`\`\`sql
ALTER TABLE ledger_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON ledger_entries
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
\`\`\`

Always set \`SET LOCAL app.current_tenant_id = '...'\` inside the transaction pooler wrapper before issuing queries.`,
        },
      ],
      mcpServers: {
        'postgres-readonly': {
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-postgres', 'postgresql://readonly@db.internal/ledger'],
          description: 'Read-only schema and EXPLAIN ANALYZE inspection against staging Postgres',
        },
        'github-pr-inspector': {
          command: 'npx',
          args: ['-y', '@modelcontextprotocol/server-github'],
          env: { GITHUB_PERSONAL_ACCESS_TOKEN: '${GITHUB_TOKEN}' },
          description: 'Fetch pull request diffs and security review comments',
        },
      },
      rules: [
        {
          id: 'rule-api-routes',
          title: 'TypeScript API Route Validation',
          glob: 'src/routes/**/*.ts',
          alwaysApply: false,
          content: 'Every route handler must validate request bodies with Zod schemas and return typed RFC 9457 Problem Details on 4xx/5xx responses.',
        },
        {
          id: 'rule-sql-migrations',
          title: 'Zero-Downtime SQL Migrations',
          glob: 'migrations/*.sql',
          alwaysApply: false,
          content: 'Never issue ACCESS EXCLUSIVE table locks without lock_timeout = 2s. Create indexes CONCURRENTLY outside transactions.',
        },
      ],
      skills: [
        {
          id: 'skill-owasp-audit',
          name: 'owasp-api-audit',
          description: 'Structured OWASP API Top 10 checklist for payment endpoints',
          triggers: ['/audit-api', 'security review'],
          content:
            'Evaluate BOLA/IDOR, broken authentication, excessive data exposure, lack of rate limiting, and SSRF risks for each proposed endpoint.',
        },
      ],
      tools: [
        { name: 'web_search', description: 'Lookup CVE advisories and PostgreSQL release notes', enabled: true },
        { name: 'code_execution', description: 'Run OpenAPI lint checks and SQL syntax verification', enabled: true },
      ],
    },
    {
      uuid: 'proj-nordic-goods-002',
      name: 'Nordic Goods Editorial & Launch Strategist',
      description:
        'Brand voice strategist and product launch copywriter for Nordic Goods minimalist home hardware.',
      created_at: '2026-10-20T08:10:00Z',
      updated_at: '2026-12-10T11:30:00Z',
      model: 'claude-sonnet-4-5',
      prompt_template: `<role>
You are the Head of Editorial & Launch Strategy for Nordic Goods.
</role>

<tone_rules>
- Write crisp, understated, tactile prose inspired by Scandinavian industrial design monographs.
- Avoid hype adjectives ("revolutionary", "game-changing", "disruptive") and exclamation marks.
- Lead with material honesty: anodized aluminum, FSC oak, solid brass, and repairability.
</tone_rules>

<artifact_guidelines>
Use Claude's Artifacts panel whenever drafting multi-section landing pages, launch email sequences, or press kits. Always ground release dates in \`q4-launch-calendar.csv\`.
</artifact_guidelines>`,
      docs: [
        {
          uuid: 'doc-manifesto-01',
          filename: 'brand-manifesto.md',
          created_at: '2026-10-20T08:15:00Z',
          content: `# Nordic Goods — Material Manifesto

We build domestic objects designed to outlast renovation cycles:
- Modular fasteners instead of adhesives.
- Unlacquered brass and brushed 6061 aluminum that patina gracefully.
- Every SKU ships with a printed assembly schematic and 10-year spare parts guarantee.`,
        },
        {
          uuid: 'doc-calendar-02',
          filename: 'q4-launch-calendar.csv',
          created_at: '2026-11-18T16:00:00Z',
          content: `milestone_date,sku,channel,deliverable,owner
2026-12-04,NG-LAMP-02,Newsletter,Architect Early Access Note,Astrid
2026-12-14,NG-LAMP-02,Web,Product Monograph & Spec Sheet,Mads
2026-12-21,NG-TRAY-05,Press,Material Sample Kit Dispatch,Freja`,
        },
      ],
      rules: [
        {
          id: 'rule-copywriting',
          title: 'Editorial Style Guardrails',
          glob: 'content/**/*.mdx',
          alwaysApply: true,
          content: 'Use metric measurements first (mm, g) followed by imperial in parentheses only on US retail pages.',
        },
      ],
      tools: [
        { name: 'web_search', description: 'Verify architectural publication deadlines', enabled: true },
      ],
    },
  ];

  const conversations = [
    {
      uuid: 'conv-meridian-01',
      name: 'Idempotency key race condition on /transfers',
      project_uuid: 'proj-meridian-api-001',
      created_at: '2026-12-11T15:00:00Z',
      updated_at: '2026-12-11T15:24:00Z',
      model: 'claude-sonnet-4-5',
      chat_messages: [
        {
          uuid: 'msg-1',
          sender: 'human',
          created_at: '2026-12-11T15:00:12Z',
          text: 'Two concurrent POST /transfers requests arrived with the same Idempotency-Key within 8ms and both passed our Redis check before committing. How should we lock this cleanly in Postgres?',
        },
        {
          uuid: 'msg-2',
          sender: 'assistant',
          created_at: '2026-12-11T15:01:05Z',
          text: `**Severity: HIGH** — Relying solely on a non-atomic Redis read-then-set creates a TOCTOU race condition on ledger mutations.

Move the authoritative idempotency lock into PostgreSQL using a unique constraint on \`(tenant_id, idempotency_key)\` with \`INSERT ... ON CONFLICT DO NOTHING RETURNING *\`.

<antArtifact title="idempotency_migration.sql" type="application/sql" language="sql">
CREATE TABLE idempotency_locks (
  tenant_id uuid NOT NULL,
  idempotency_key uuid NOT NULL,
  request_hash text NOT NULL,
  response_status int,
  response_body jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (tenant_id, idempotency_key)
);

ALTER TABLE idempotency_locks ENABLE ROW LEVEL SECURITY;
</antArtifact>

If the insert returns zero rows, return \`409 Conflict\` if the payload hash differs or replay the cached \`response_body\` once committed.`,
        },
        {
          uuid: 'msg-3',
          sender: 'human',
          created_at: '2026-12-11T15:20:00Z',
          text: 'What if the first request crashes mid-transaction before writing response_status?',
        },
        {
          uuid: 'msg-4',
          sender: 'assistant',
          created_at: '2026-12-11T15:24:00Z',
          text: 'Because the `INSERT` runs inside the same PostgreSQL transaction as the ledger debit/credit, any crash or unhandled exception automatically rolls back the lock row—allowing the client to safely retry with the same `Idempotency-Key`.',
        },
      ],
    },
    {
      uuid: 'conv-meridian-02',
      name: 'RLS policy review for statements table',
      project_uuid: 'proj-meridian-api-001',
      created_at: '2026-12-12T17:10:00Z',
      updated_at: '2026-12-12T17:45:00Z',
      model: 'claude-sonnet-4-5',
      chat_messages: [
        {
          uuid: 'msg-5',
          sender: 'human',
          created_at: '2026-12-12T17:10:00Z',
          text: 'Can we share a composite index on (tenant_id, statement_month) across both API queries and the RLS predicate?',
        },
        {
          uuid: 'msg-6',
          sender: 'assistant',
          created_at: '2026-12-12T17:12:00Z',
          text: 'Yes—PostgreSQL appends the RLS `USING` clause to the query planner, so a leading `tenant_id` column in `(tenant_id, statement_month DESC)` serves both the RLS tenant filter and chronological statement pagination with an Index Only Scan.',
        },
      ],
    },
    {
      uuid: 'conv-nordic-01',
      name: 'NG-LAMP-02 Product Monograph Opening Copy',
      project_uuid: 'proj-nordic-goods-002',
      created_at: '2026-12-09T09:15:00Z',
      updated_at: '2026-12-09T09:30:00Z',
      model: 'claude-sonnet-4-5',
      chat_messages: [
        {
          uuid: 'msg-7',
          sender: 'human',
          created_at: '2026-12-09T09:15:00Z',
          text: 'Draft the hero headline and opening paragraph for the NG-LAMP-02 desk lamp monograph launching December 14.',
        },
        {
          uuid: 'msg-8',
          sender: 'assistant',
          created_at: '2026-12-09T09:16:00Z',
          text: `**Headline:** Machined aluminum, balanced on a single brass counterweight.

**Body:** Designed for desks where light should arrive without visual noise, NG-LAMP-02 pairs a CNC-milled 6061 aluminum shade with a serviceable LED array rated for 50,000 hours. Every joint tightens with a standard 4 mm hex key—no glued housings, no proprietary drivers.`,
        },
      ],
    },
    {
      uuid: 'conv-nordic-02',
      name: 'Press kit dispatch checklist for December 21',
      project_uuid: 'proj-nordic-goods-002',
      created_at: '2026-12-10T11:00:00Z',
      updated_at: '2026-12-10T11:30:00Z',
      model: 'claude-sonnet-4-5',
      chat_messages: [
        {
          uuid: 'msg-9',
          sender: 'human',
          created_at: '2026-12-10T11:00:00Z',
          text: 'Summarize what needs to go into the NG-TRAY-05 material sample box for design editors.',
        },
        {
          uuid: 'msg-10',
          sender: 'assistant',
          created_at: '2026-12-10T11:30:00Z',
          text: 'Include three anodized aluminum swatches, one raw unlacquered brass disc, the printed 1:1 assembly schematic card, and a QR-free plain-text spec sheet noting dimensions in millimeters.',
        },
      ],
    },
  ];

  zip.file('projects.json', JSON.stringify(projects, null, 2));
  zip.file('conversations.json', JSON.stringify(conversations, null, 2));

  const blob = await zip.generateAsync({ type: 'blob' });
  return new File([blob], 'claude-export-sample-2026.zip', { type: 'application/zip' });
}
