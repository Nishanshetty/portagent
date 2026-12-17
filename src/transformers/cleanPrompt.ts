export interface CleanPromptResult {
  cleaned: string;
  changesApplied: string[];
}

const STRIP_INTERNAL_BLOCK_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  {
    pattern: /<anthropic_thinking_mode>[\s\S]*?<\/anthropic_thinking_mode>/gi,
    label: 'Removed <anthropic_thinking_mode> directive block',
  },
  {
    pattern: /<antThinking>[\s\S]*?<\/antThinking>/gi,
    label: 'Removed <antThinking> scratchpad block',
  },
  {
    pattern: /<claude_info>[\s\S]*?<\/claude_info>/gi,
    label: 'Removed <claude_info> metadata wrapper',
  },
];

const STRUCTURAL_XML_TAGS = [
  'role',
  'identity',
  'instructions',
  'system_instructions',
  'rules',
  'tone_rules',
  'constraints',
  'context',
  'claude_context',
  'project_context',
  'knowledge_usage',
  'artifact_guidelines',
  'output_format',
  'examples',
  'workflow',
  'guidelines',
];

function formatTagHeading(tag: string): string {
  return tag
    .replace(/^claude_/, '')
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

export function cleanPrompt(rawPrompt: string, targetClient?: string): CleanPromptResult {
  if (!rawPrompt.trim()) {
    return { cleaned: '', changesApplied: [] };
  }

  let output = rawPrompt;
  const changesApplied: string[] = [];

  for (const rule of STRIP_INTERNAL_BLOCK_PATTERNS) {
    if (rule.pattern.test(output)) {
      output = output.replace(rule.pattern, '');
      changesApplied.push(rule.label);
    }
  }

  let convertedXmlSections = 0;
  for (const tag of STRUCTURAL_XML_TAGS) {
    const regex = new RegExp(`<${tag}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'gi');
    if (regex.test(output)) {
      output = output.replace(regex, (_match, inner: string) => {
        convertedXmlSections += 1;
        const heading = formatTagHeading(tag);
        const trimmedInner = inner.trim();
        return `\n\n## ${heading}\n\n${trimmedInner}\n\n`;
      });
    }
  }

  if (convertedXmlSections > 0) {
    changesApplied.push(
      `Converted ${convertedXmlSections} XML prompt section${convertedXmlSections === 1 ? '' : 's'} into Markdown headings`
    );
  }

  // Replace inline <antArtifact ...> references or instructions
  if (/<\/?antArtifact[^>]*>/i.test(output) || /<artifacts?>/i.test(output)) {
    output = output
      .replace(/<\/?antArtifact[^>]*>/gi, '')
      .replace(/<\/?artifacts?>/gi, '');
    changesApplied.push('Stripped <antArtifact> / <artifacts> XML tags');
  }

  // Normalize vendor-specific phrasing cleanly
  const targetLabel = targetClient && targetClient.trim().length > 0 ? targetClient : 'this AI workspace';
  let phrasingChanges = 0;

  const phrasingRules: Array<[RegExp, string]> = [
    [/\bClaude(?:'s)?\s+Artifacts?\s+(?:panel|pane|window|feature)\b/gi, 'structured Markdown or fenced code blocks'],
    [/\b(?:create|render|output)\s+(?:an?\s+)?Artifact\b/gi, 'output a clearly titled code block or Markdown document'],
    [/\bClaude\s+Project\s+knowledge(?:\s+files?)?\b/gi, 'attached project knowledge files'],
    [/\bin\s+this\s+Claude\s+Project\b/gi, `in ${targetLabel}`],
    [/\bYou\s+are\s+Claude\b/gi, 'You are an expert assistant'],
    [/\bAs\s+Claude,\s*/gi, ''],
  ];

  for (const [regex, replacement] of phrasingRules) {
    if (regex.test(output)) {
      output = output.replace(regex, replacement);
      phrasingChanges += 1;
    }
  }

  if (phrasingChanges > 0) {
    changesApplied.push(`Normalized ${phrasingChanges} source-specific phrasing pattern${phrasingChanges === 1 ? '' : 's'}`);
  }

  // Collapse excessive blank lines and trim outer spacing
  const collapsed = output.replace(/\n{3,}/g, '\n\n').trim();
  if (collapsed !== output.trim() && changesApplied.length === 0) {
    changesApplied.push('Normalized whitespace and line breaks');
  }

  return {
    cleaned: collapsed,
    changesApplied,
  };
}
