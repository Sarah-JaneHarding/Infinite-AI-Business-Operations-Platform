export interface AgentMessage {
  id: string;
  fromAgentId: string;
  toAgentId: string | 'BROADCAST_ALL' | 'COO_ORCHESTRATOR';
  subject: string;
  content: string;
  timestamp: string;
  status: 'SENT' | 'RECEIVED' | 'PROCESSED' | 'ACKNOWLEDGED';
}

export interface AgentHandoff {
  id: string;
  fromAgentId: string;
  toAgentId: string;
  artefactId?: string;
  title: string;
  description: string;
  status: 'PENDING_REVIEW' | 'APPROVED_HANDOFF' | 'REJECTED_HANDOFF' | 'EXECUTED';
  proposedBy: string;
  reviewedBy?: string;
  at: string;
  note?: string;
}
