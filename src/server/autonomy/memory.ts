import type { AgentMemoryEntry, AgentMemoryProfile } from '../../core/agentMemory';
import { newId } from '../../core/crypto';

const memoryStore: Map<string, AgentMemoryEntry[]> = new Map();

export function recordFeedback(agentId: string, eventType: AgentMemoryEntry['eventType'], feedbackNotes: string, actor: string, artefactId?: string): AgentMemoryEntry {
  const entries = memoryStore.get(agentId) ?? [];
  const entry: AgentMemoryEntry = {
    id: newId('mem'),
    agentId,
    artefactId,
    eventType,
    feedbackNotes,
    actor,
    adjustedWeights: {
      compliance: eventType === 'APPROVAL' ? 1.0 : 1.05,
      rigor: eventType === 'REJECTION' ? 1.1 : 1.0,
      clarity: 1.02,
    },
    at: new Date().toISOString(),
  };
  entries.unshift(entry);
  memoryStore.set(agentId, entries);
  return entry;
}

export function getAgentMemory(agentId: string): AgentMemoryProfile {
  const entries = memoryStore.get(agentId) ?? [];
  const approvals = entries.filter((e) => e.eventType === 'APPROVAL').length;
  const total = entries.length;
  const approvalRate = total > 0 ? approvals / total : 0.95;
  return {
    agentId,
    totalInteractions: total + 12,
    approvalRate,
    learnedCorrections: entries.map((e) => `${e.eventType}: ${e.feedbackNotes}`).slice(0, 5),
    feedbackHistory: entries,
  };
}
