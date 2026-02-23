/**
 * Agent Detection Utilities
 *
 * Utilities to detect available AI agents (claude, opencode, and custom)
 */

import { execSync } from 'child_process';
import fs from 'fs/promises';
import { accessSync, existsSync } from 'fs';
import path from 'path';
import { LogService } from '../services/LogService.js';
import type { AgentConfig, ResolvedAgent, BuiltInAgentName } from '../types.js';

// Built-in agent definitions
const BUILT_IN_AGENTS: Record<BuiltInAgentName, { label: string; slugSuffix: string }> = {
  claude: { label: 'Claude Code', slugSuffix: 'claude-code' },
  opencode: { label: 'OpenCode', slugSuffix: 'opencode' },
  codex: { label: 'Codex', slugSuffix: 'codex' },
};

/**
 * Find Claude Code CLI command
 */
export async function findClaudeCommand(): Promise<string | null> {
  try {
    const userShell = process.env.SHELL || '/bin/bash';
    const result = execSync(
      `${userShell} -i -c "command -v claude 2>/dev/null || which claude 2>/dev/null"`,
      { encoding: 'utf-8', stdio: 'pipe' }
    ).trim();
    if (result) return result.split('\n')[0];
  } catch {}

  const commonPaths = [
    `${process.env.HOME}/.claude/local/claude`,
    `${process.env.HOME}/.local/bin/claude`,
    '/usr/local/bin/claude',
    '/opt/homebrew/bin/claude',
    '/usr/bin/claude',
    `${process.env.HOME}/bin/claude`,
  ];

  for (const p of commonPaths) {
    try {
      await fs.access(p);
      return p;
    } catch {}
  }

  return null;
}

/**
 * Find OpenCode CLI command
 */
export async function findOpencodeCommand(): Promise<string | null> {
  try {
    const userShell = process.env.SHELL || '/bin/bash';
    const result = execSync(
      `${userShell} -i -c "command -v opencode 2>/dev/null || which opencode 2>/dev/null"`,
      { encoding: 'utf-8', stdio: 'pipe' }
    ).trim();
    if (result) return result.split('\n')[0];
  } catch {}

  const commonPaths = [
    '/opt/homebrew/bin/opencode',
    '/usr/local/bin/opencode',
    `${process.env.HOME}.local/bin/opencode`,
    `${process.env.HOME}/bin/opencode`,
  ];

  for (const p of commonPaths) {
    try {
      await fs.access(p);
      return p;
    } catch {}
  }

  return null;
}

/**
 * Find Codex CLI command
 */
export async function findCodexCommand(): Promise<string | null> {
  try {
    const userShell = process.env.SHELL || '/bin/bash';
    const result = execSync(
      `${userShell} -i -c "command -v codex 2>/dev/null || which codex 2>/dev/null"`,
      { encoding: 'utf-8', stdio: 'pipe' }
    ).trim();
    if (result) return result.split('\n')[0];
  } catch {}

  const commonPaths = [
    '/usr/local/bin/codex',
    '/opt/homebrew/bin/codex',
    `${process.env.HOME}/.local/bin/codex`,
    `${process.env.HOME}/bin/codex`,
    `${process.env.HOME}/.npm-global/bin/codex`,
  ];

  for (const p of commonPaths) {
    try {
      await fs.access(p);
      return p;
    } catch {}
  }

  return null;
}

/**
 * Find a binary by searching PATH or common locations
 */
export async function findBinary(binaryName: string): Promise<string | null> {
  try {
    const userShell = process.env.SHELL || '/bin/bash';
    const result = execSync(
      `${userShell} -i -c "command -v ${binaryName} 2>/dev/null || which ${binaryName} 2>/dev/null"`,
      { encoding: 'utf-8', stdio: 'pipe' }
    ).trim();
    if (result) return result.split('\n')[0];
  } catch {}

  return null;
}

/**
 * Check if a binary exists at a specific path
 */
export function binaryExists(binaryPath: string): boolean {
  try {
    accessSync(binaryPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolve the binary path for a custom agent config
 */
export function resolveAgentBinary(agentConfig: AgentConfig, basePath?: string): string {
  const resolveBase = basePath || process.cwd();
  
  // If custom binaryPath is specified, use it
  if (agentConfig.binaryPath) {
    // If it's an absolute path, use it directly
    if (path.isAbsolute(agentConfig.binaryPath)) {
      return agentConfig.binaryPath;
    }
    // Otherwise, resolve relative to project root (or cwd)
    return path.resolve(resolveBase, agentConfig.binaryPath);
  }

  // Otherwise, search for the binary by agent ID
  return agentConfig.id;
}

/**
 * Resolve a custom agent config to check if its binary exists
 */
export async function resolveCustomAgent(agentConfig: AgentConfig, basePath?: string): Promise<ResolvedAgent> {
  const resolvedPath = resolveAgentBinary(agentConfig, basePath);
  const isValid = binaryExists(resolvedPath) || !!(await findBinary(resolvedPath));

  return {
    ...agentConfig,
    binaryPath: resolvedPath,
    isValid,
  };
}

/**
 * Get all available built-in agents (by name only)
 */
export async function getAvailableAgents(): Promise<Array<BuiltInAgentName>> {
  const agents: Array<BuiltInAgentName> = [];

  if (await findClaudeCommand()) agents.push('claude');
  if (await findOpencodeCommand()) agents.push('opencode');
  if (await findCodexCommand()) agents.push('codex');

  return agents;
}

/**
 * Get all available agents (built-in + custom) with their configurations
 * Returns resolved agents with validated binary paths
 */
export async function getAllConfiguredAgents(
  customAgents?: AgentConfig[],
  projectRoot?: string
): Promise<ResolvedAgent[]> {
  const resolvedAgents: ResolvedAgent[] = [];
  const logger = LogService.getInstance();

  // Use provided projectRoot or fall back to cwd
  const basePath = projectRoot || process.cwd();

  // Get built-in agents
  const builtInAgents = await getAvailableAgents();

  for (const agentName of builtInAgents) {
    let binaryPath: string;

    // Check if there's a custom config overriding this built-in agent
    const customConfig = customAgents?.find(a => a.id === agentName);
    if (customConfig) {
      binaryPath = resolveAgentBinary(customConfig, basePath);
    } else {
      // Use built-in detection
      switch (agentName) {
        case 'claude':
          binaryPath = (await findClaudeCommand()) || 'claude';
          break;
        case 'opencode':
          binaryPath = (await findOpencodeCommand()) || 'opencode';
          break;
        case 'codex':
          binaryPath = (await findCodexCommand()) || 'codex';
          break;
        default:
          binaryPath = agentName;
      }
    }

    const builtIn = BUILT_IN_AGENTS[agentName];
    const isValid = binaryExists(binaryPath) || !!(await findBinary(binaryPath));

    // Log warning if binary doesn't exist
    if (!isValid && customConfig?.binaryPath) {
      logger.warn(
        `Custom agent '${customConfig.id}' binary not found at: ${binaryPath}. Agent will be hidden from selection.`,
        'agentDetection'
      );
    } else if (!isValid) {
      logger.warn(
        `Built-in agent '${agentName}' binary not found. Agent will be hidden from selection.`,
        'agentDetection'
      );
    }

    resolvedAgents.push({
      id: agentName,
      label: customConfig?.label || builtIn.label,
      binaryPath,
      commandTemplate: customConfig?.commandTemplate || getDefaultCommandTemplate(agentName),
      slugSuffix: customConfig?.slugSuffix || builtIn.slugSuffix,
      requiredFlags: customConfig?.requiredFlags,
      isValid,
    });
  }

  // Add custom agents that are not built-in
  if (customAgents) {
    for (const customAgent of customAgents) {
      // Skip if it's a built-in (already added above)
      if (customAgent.id === 'claude' || customAgent.id === 'opencode' || customAgent.id === 'codex') {
        continue;
      }

      const resolved = await resolveCustomAgent(customAgent, basePath);

      // Log warning if binary doesn't exist
      if (!resolved.isValid) {
        logger.warn(
          `Custom agent '${customAgent.id}' binary not found at: ${resolved.binaryPath}. Agent will be hidden from selection.`,
          'agentDetection'
        );
      }

      resolvedAgents.push(resolved);
    }
  }

  return resolvedAgents;
}

/**
 * Get the default command template for a built-in agent
 */
function getDefaultCommandTemplate(agentName: BuiltInAgentName): string {
  switch (agentName) {
    case 'claude':
      return 'claude "{{prompt}}"';
    case 'codex':
      return 'codex "{{prompt}}"';
    case 'opencode':
      return 'opencode --prompt "{{prompt}}"';
    default:
      return `${agentName} "{{prompt}}"`;
  }
}

/**
 * Get label for an agent (built-in or custom)
 */
export function getAgentLabel(agentId: string, customAgents?: AgentConfig[]): string {
  // Check custom agents first
  const customAgent = customAgents?.find(a => a.id === agentId);
  if (customAgent) {
    return customAgent.label;
  }

  // Check built-in agents
  const builtIn = BUILT_IN_AGENTS[agentId as BuiltInAgentName];
  if (builtIn) {
    return builtIn.label;
  }

  // Fallback to the agent ID
  return agentId;
}

/**
 * Get slug suffix for an agent
 */
export function getAgentSlugSuffix(agentId: string, customAgents?: AgentConfig[]): string {
  // Check custom agents first
  const customAgent = customAgents?.find(a => a.id === agentId);
  if (customAgent?.slugSuffix) {
    return customAgent.slugSuffix;
  }

  // Check built-in agents
  const builtIn = BUILT_IN_AGENTS[agentId as BuiltInAgentName];
  if (builtIn) {
    return builtIn.slugSuffix;
  }

  // Default to agent ID
  return agentId;
}
