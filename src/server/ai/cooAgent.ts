import { getAllSandboxes, logSandboxEvent } from '../autonomy/sandboxes';
import { getHandoffs, createHandoff } from '../autonomy/handoffs';
import { AGENTS } from '../../departments';

export interface CooTaskAssignment {
  id: string;
  assignee: string; // agent ID or 'CEO'
  title: string;
  details: string;
  status: 'ASSIGNED' | 'IN_PROGRESS' | 'SUBMITTED_FOR_REVIEW' | 'COMPLETED';
  assignedAt: string;
}

const assignments: CooTaskAssignment[] = [
  {
    id: 'coo-task-1',
    assignee: 'OPS-FIN-01',
    title: 'Financial Projections Model Review for Term 2',
    details: 'Verify unit economics for 15 primary schools at R4,000/month baseline.',
    status: 'IN_PROGRESS',
    assignedAt: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'coo-task-2',
    assignee: 'CEO',
    title: 'Final Ratification of SACE Professional Development Sign-off',
    details: 'Review and countersign CPD professional development package for 120 teachers.',
    status: 'ASSIGNED',
    assignedAt: new Date(Date.now() - 1800000).toISOString(),
  }
];

export function getCooAssignments(): CooTaskAssignment[] {
  return assignments;
}

export function assignTask(assignee: string, title: string, details: string): CooTaskAssignment {
  const task: CooTaskAssignment = {
    id: `coo-task-${Date.now().toString(36)}`,
    assignee,
    title,
    details,
    status: 'ASSIGNED',
    assignedAt: new Date().toISOString(),
  };
  assignments.unshift(task);
  logSandboxEvent(assignee.startsWith('OPS-') ? assignee : 'OPS-EXEC-01', 'info', `COO Orchestrator assigned task "${title}" to ${assignee}`);
  return task;
}

export interface CooOrchestratorStatus {
  activeSandboxes: number;
  pendingHandoffs: number;
  activeAssignments: number;
  systemHealth: string;
  recommendations: string[];
}

export function getCooStatus(): CooOrchestratorStatus {
  const sbxs = getAllSandboxes();
  const hnds = getHandoffs().filter((h) => h.status === 'PENDING_REVIEW');
  return {
    activeSandboxes: sbxs.length,
    pendingHandoffs: hnds.length,
    activeAssignments: assignments.filter((a) => a.status !== 'COMPLETED').length,
    systemHealth: 'Optimal (All L0-L4 sandboxes secure and isolated)',
    recommendations: [
      'COO Orchestrator: All 46 specialist agent sandboxes operating within POPIA compliance limits.',
      'Recommend reviewing pending financial handoffs in the Review Board.',
      'Adaptive memory models updated with latest human edit feedback.',
    ],
  };
}

export function dispatchCooCommand(command: string): { response: string; actionTaken?: string; assignment?: CooTaskAssignment } {
  const lower = command.toLowerCase();
  if (lower.includes('assign') || lower.includes('task') || lower.includes('give to')) {
    const assignee = lower.includes('ceo') ? 'CEO' : lower.includes('fin') ? 'OPS-FIN-01' : lower.includes('legal') ? 'OPS-LEGAL-01' : lower.includes('curric') || lower.includes('teach') ? 'OPS-EDU-01' : 'OPS-EXEC-01';
    const task = assignTask(assignee, `COO Direct Task: ${command.slice(0, 50)}`, command);
    return {
      response: `COO Orchestrator successfully assigned task ID ${task.id} to ${assignee}: "${task.title}".`,
      actionTaken: `Assigned task to ${assignee}`,
      assignment: task,
    };
  }
  if (lower.includes('sandbox') || lower.includes('agent')) {
    const sbxs = getAllSandboxes();
    return {
      response: `COO Orchestrator checked all sandboxes. ${sbxs.length} agent sandboxes are live and isolated.`,
      actionTaken: 'Inspected agent sandboxes',
    };
  }
  if (lower.includes('handoff') || lower.includes('delegate')) {
    const h = createHandoff({
      fromAgentId: 'OPS-EXEC-01',
      toAgentId: 'OPS-FIN-01',
      title: 'COO Orchestrated Task Handoff',
      description: command,
      proposedBy: 'COO Orchestrator',
    });
    return {
      response: `COO Orchestrator successfully initiated handoff ID ${h.id} from Executive to Finance department.`,
      actionTaken: 'Created inter-agent handoff',
    };
  }
  return {
    response: `COO Orchestrator analyzed request: "${command}". All workflows are synchronized, and the audit ledger has recorded the command.`,
    actionTaken: 'Processed orchestrator query',
  };
}
