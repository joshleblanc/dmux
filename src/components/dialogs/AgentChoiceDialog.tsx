import React from 'react';
import { Box, Text } from 'ink';
import type { ResolvedAgent } from '../../types.js';

interface AgentChoiceDialogProps {
  agentChoice: string | null;
  availableAgents: ResolvedAgent[];
}

const AgentChoiceDialog: React.FC<AgentChoiceDialogProps> = ({ agentChoice, availableAgents }) => {
  // Filter to only valid agents
  const validAgents = availableAgents.filter(a => a.isValid);

  // Generate keyboard hints
  const getKeyboardHint = (index: number): string => {
    if (index === 0) return '1';
    if (index === 1) return '2';
    if (index === 2) return '3';
    // For 4+, use number keys
    return String(index + 1);
  };

  // Get keyboard shortcut letter for built-in agents
  const getKeyLetter = (agentId: string): string => {
    switch (agentId) {
      case 'claude': return 'C';
      case 'opencode': return 'O';
      case 'codex': return 'X';
      default: return '';
    }
  };

  return (
    <Box borderStyle="round" borderColor="cyan" paddingX={1} marginTop={1}>
      <Box flexDirection="column">
        <Text>Select agent (←/→, number keys, Enter, ESC):</Text>
        <Box marginTop={1} gap={3}>
          {validAgents.map((agent, index) => (
            <Box key={agent.id}>
              <Text color={agentChoice === agent.id ? 'cyan' : 'white'}>
                {agentChoice === agent.id ? '▶ ' : '  '}
              </Text>
              <Text color={agentChoice === agent.id ? 'cyan' : 'white'}>
                {agent.label}
              </Text>
              <Text dimColor> ({getKeyboardHint(index)})</Text>
              {getKeyLetter(agent.id) && (
                <Text dimColor>/{getKeyLetter(agent.id)}</Text>
              )}
            </Box>
          ))}
        </Box>
      </Box>
    </Box>
  );
};

export default AgentChoiceDialog;