export interface AgentMemoryEntry {
  id: string;
  agentId: string;
  artefactId?: string;
  eventType: 'APPROVAL' | 'REJECTION' | 'HUMAN_EDIT' | 'QUARANTINE';
  feedbackNotes: string;
  actor: string;
  adjustedWeights: Record<string, number>;
  at: string;
}

export interface AgentMemoryProfile {
  agentId: string;
  totalInteractions: number;
  approvalRate: number;
  learnedCorrections: string[];
  feedbackHistory: AgentMemoryEntry[];
}
