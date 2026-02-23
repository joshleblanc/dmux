import { useEffect, useState } from 'react';
import { execSync } from 'child_process';
import fs from 'fs/promises';
import type { ResolvedAgent, AgentConfig } from '../types.js';
import { getAllConfiguredAgents } from '../utils/agentDetection.js';
import { SettingsManager } from '../utils/settingsManager.js';

interface UseAgentDetectionOptions {
  projectRoot?: string;
}

export default function useAgentDetection(options?: UseAgentDetectionOptions) {
  const [availableAgents, setAvailableAgents] = useState<ResolvedAgent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        // Get custom agent configs from settings
        let customAgents: AgentConfig[] = [];
        
        if (options?.projectRoot) {
          const settingsManager = new SettingsManager(options.projectRoot);
          customAgents = settingsManager.getAgentConfigs();
        }

        // Get all configured agents (built-in + custom)
        // Pass projectRoot for proper relative path resolution
        const agents = await getAllConfiguredAgents(customAgents, options?.projectRoot);
        setAvailableAgents(agents);
      } catch (error) {
        // Fall back to built-in detection only
        const agents = await getAllConfiguredAgents([], options?.projectRoot);
        setAvailableAgents(agents);
      } finally {
        setIsLoading(false);
      }
    })();
  }, [options?.projectRoot]);

  return { availableAgents, isLoading };
}

/**
 * Detect only built-in agents (for backward compatibility)
 * Use useAgentDetection for full agent support
 */
export async function detectBuiltInAgents(projectRoot?: string): Promise<ResolvedAgent[]> {
  return getAllConfiguredAgents([], projectRoot);
}
