import type { ResolvedAgent, BuiltInAgentName, AgentConfig } from '../types.js';

export type AgentName = BuiltInAgentName | string; // Supports custom agent IDs

export interface AgentLaunchOption {
  id: string;
  label: string;
  agents: AgentName[];
  isPair: boolean;
}

// Import from agentDetection for built-in agent info
const BUILT_IN_AGENTS: Record<BuiltInAgentName, { label: string; slugSuffix: string }> = {
  claude: { label: 'Claude Code', slugSuffix: 'claude-code' },
  opencode: { label: 'OpenCode', slugSuffix: 'opencode' },
  codex: { label: 'Codex', slugSuffix: 'codex' },
};

export function getAgentLabel(agent: AgentName, customAgents?: AgentConfig[]): string {
  // Check custom agents first
  const customAgent = customAgents?.find(a => a.id === agent);
  if (customAgent) {
    return customAgent.label;
  }

  // Check built-in agents
  const builtIn = BUILT_IN_AGENTS[agent as BuiltInAgentName];
  if (builtIn) {
    return builtIn.label;
  }

  // Fallback to agent ID
  return agent;
}

export function getAgentSlugSuffix(agent: AgentName, customAgents?: AgentConfig[]): string {
  // Check custom agents first
  const customAgent = customAgents?.find(a => a.id === agent);
  if (customAgent?.slugSuffix) {
    return customAgent.slugSuffix;
  }

  // Check built-in agents
  const builtIn = BUILT_IN_AGENTS[agent as BuiltInAgentName];
  if (builtIn) {
    return builtIn.slugSuffix;
  }

  // Default to agent ID
  return agent;
}

export function appendSlugSuffix(baseSlug: string, slugSuffix?: string): string {
  if (!slugSuffix) return baseSlug;

  const normalizedSuffix = slugSuffix
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!normalizedSuffix) return baseSlug;
  if (baseSlug === normalizedSuffix || baseSlug.endsWith(`-${normalizedSuffix}`)) {
    return baseSlug;
  }

  return `${baseSlug}-${normalizedSuffix}`;
}

/**
 * Build agent launch options from resolved agents (including custom)
 */
export function buildAgentLaunchOptions(
  availableAgents: ResolvedAgent[]
): AgentLaunchOption[] {
  // Filter to only valid agents (binary exists)
  const validAgents = availableAgents.filter(a => a.isValid);

  const uniqueAgents = validAgents.filter(
    (agent, index) => validAgents.findIndex(a => a.id === agent.id) === index
  );

  const singleAgentOptions: AgentLaunchOption[] = uniqueAgents.map((agent) => ({
    id: agent.id,
    label: agent.label,
    agents: [agent.id],
    isPair: false,
  }));

  const pairOptions: AgentLaunchOption[] = [];
  for (let i = 0; i < uniqueAgents.length; i++) {
    for (let j = i + 1; j < uniqueAgents.length; j++) {
      const first = uniqueAgents[i];
      const second = uniqueAgents[j];
      pairOptions.push({
        id: `${first.id}+${second.id}`,
        label: `A/B: ${first.label} + ${second.label}`,
        agents: [first.id, second.id],
        isPair: true,
      });
    }
  }

  return [...singleAgentOptions, ...pairOptions];
}

/**
 * Build command for launching an agent with a prompt
 * Uses custom command template if available
 */
export function buildAgentCommand(
  agentId: string,
  prompt: string,
  agentConfig?: ResolvedAgent,
  permissionFlags?: string
): string {
  // Use custom command template if available
  if (agentConfig?.commandTemplate) {
    let cmd = agentConfig.commandTemplate.replace('{{prompt}}', `"${escapePrompt(prompt)}"`);

    // Add required flags from config
    if (agentConfig.requiredFlags?.length) {
      cmd += ' ' + agentConfig.requiredFlags.join(' ');
    }

    // Add permission flags if provided
    if (permissionFlags) {
      cmd += ' ' + permissionFlags;
    }

    return cmd;
  }

  // Fall back to basic agent invocation with prompt
  // This handles both built-in agents and custom agents without templates
  const permissionSuffix = permissionFlags ? ` ${permissionFlags}` : '';
  return `${agentId} "${escapePrompt(prompt)}"${permissionSuffix}`;
}

/**
 * Build command for a built-in agent
 */
function buildBuiltInAgentCommand(
  agent: BuiltInAgentName,
  prompt: string,
  permissionFlags?: string
): string {
  const permissionSuffix = permissionFlags ? ` ${permissionFlags}` : '';

  switch (agent) {
    case 'claude':
      return `claude "${escapePrompt(prompt)}"${permissionSuffix}`;
    case 'codex':
      return `codex "${escapePrompt(prompt)}"${permissionSuffix}`;
    case 'opencode':
      return `opencode --prompt "${escapePrompt(prompt)}"`;
    default:
      return `${agent} "${escapePrompt(prompt)}"${permissionSuffix}`;
  }
}

/**
 * Escape special characters in prompt for shell
 */
function escapePrompt(prompt: string): string {
  return prompt
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/`/g, '\\`')
    .replace(/\$/g, '\\$');
}

/**
 * Resolve CLI permission flags for a given agent and dmux permissionMode.
 */
export function getPermissionFlags(
  agent: AgentName,
  permissionMode: '' | 'plan' | 'acceptEdits' | 'bypassPermissions' | undefined,
  customAgents?: AgentConfig[]
): string {
  const mode = permissionMode || '';

  // Check if this is a custom agent with required flags
  const customAgent = customAgents?.find(a => a.id === agent);
  if (customAgent?.requiredFlags?.length) {
    // Combine custom required flags with permission mode flags
    const customFlags = customAgent.requiredFlags.join(' ');
    const permissionFlagStr = getBuiltInPermissionFlags(agent, mode);
    if (customFlags && permissionFlagStr) {
      return `${customFlags} ${permissionFlagStr}`;
    }
    return customFlags || permissionFlagStr;
  }

  // Built-in agent handling
  return getBuiltInPermissionFlags(agent, mode);
}

/**
 * Get permission flags for built-in agents
 */
function getBuiltInPermissionFlags(
  agent: string,
  permissionMode: string
): string {
  if (agent === 'claude') {
    if (permissionMode === 'plan') return '--permission-mode plan';
    if (permissionMode === 'acceptEdits') return '--permission-mode acceptEdits';
    if (permissionMode === 'bypassPermissions') return '--dangerously-skip-permissions';
    return '';
  }

  if (agent === 'codex') {
    if (permissionMode === 'acceptEdits') return '--approval-mode auto-edit';
    if (permissionMode === 'bypassPermissions') return '--dangerously-bypass-approvals-and-sandbox';
    return '';
  }

  // opencode and custom agents have no equivalent permission flags
  return '';
}
