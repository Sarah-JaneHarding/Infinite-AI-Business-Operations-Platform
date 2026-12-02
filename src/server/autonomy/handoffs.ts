import type { AgentMessage, AgentHandoff } from '../../core/handoffs';
import { newId } from '../../core/crypto';

const messages: AgentMessage[] = [
  {
    id: 'msg-1',
    fromAgentId: 'OPS-EXEC-01',
    toAgentId: 'OPS-FIN-01',
    subject: 'Initial School Pilot Budget Alignment',
    content: 'Coordinated pilot cost projections at R4,000/mo per school. Ready for financial review.',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    status: 'ACKNOWLEDGED',
  },
  {
    id: 'msg-2',
    fromAgentId: 'OPS-FIN-01',
    toAgentId: 'OPS-LEGAL-01',
    subject: 'POPIA §72 Compliance Check on Financial Records',
    content: 'Confirmed no PII crosses cross-border infrastructure. Requesting legal signoff.',
    timestamp: new Date(Date.now() - 1800000).toISOString(),
    status: 'PROCESSED',
  }
];

const handoffs: AgentHandoff[] = [
  {
    id: 'hnd-1',
    fromAgentId: 'OPS-FIN-01',
    toAgentId: 'OPS-EXEC-01',
    title: 'School Financial Projections Handoff',
    description: 'Approved financial model for 15 primary schools ready for executive presentation.',
    status: 'APPROVED_HANDOFF',
    proposedBy: 'Autonomous: OPS-FIN-01',
    reviewedBy: 'Founder',
    at: new Date(Date.now() - 7200000).toISOString(),
    note: 'Approved and verified by Review Board.',
  }
];

export function getMessages(): AgentMessage[] {
  return messages;
}

export function sendMessage(msg: Omit<AgentMessage, 'id' | 'timestamp' | 'status'>): AgentMessage {
  const m: AgentMessage = {
    id: newId('msg'),
    ...msg,
    timestamp: new Date().toISOString(),
    status: 'SENT',
  };
  messages.unshift(m);
  return m;
}

export function getHandoffs(): AgentHandoff[] {
  return handoffs;
}

export function createHandoff(h: Omit<AgentHandoff, 'id' | 'at' | 'status'>): AgentHandoff {
  const handoff: AgentHandoff = {
    id: newId('hnd'),
    ...h,
    status: 'PENDING_REVIEW',
    at: new Date().toISOString(),
  };
  handoffs.unshift(handoff);
  return handoff;
}

export function reviewHandoff(id: string, status: 'APPROVED_HANDOFF' | 'REJECTED_HANDOFF', reviewer: string, note?: string): AgentHandoff | undefined {
  const h = handoffs.find((x) => x.id === id);
  if (!h) return undefined;
  h.status = status;
  h.reviewedBy = reviewer;
  if (note) h.note = note;
  return h;
}
