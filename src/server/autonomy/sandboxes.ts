import { AGENTS } from '../../departments';
import type { AgentSandbox } from '../../core/sandboxes';

const sandboxes: Map<string, AgentSandbox> = new Map();

export function initSandboxes() {
  if (sandboxes.size > 0) return;
  for (const agent of AGENTS) {
    sandboxes.set(agent.id, {
      id: `sbx-${agent.id.toLowerCase()}`,
      agentId: agent.id,
      agentName: agent.name,
      departmentId: agent.dept,
      status: 'IDLE',
      sandboxProfile: {
        memoryLimitMb: 512,
        cpuCores: 1,
        networkIsolated: true,
        timeoutMs: 30000,
      },
      metrics: {
        totalRuns: Math.floor(Math.random() * 15) + 3,
        successRate: 0.94 + Math.random() * 0.05,
        avgLatencyMs: Math.floor(Math.random() * 800) + 200,
        lastActive: new Date().toISOString(),
      },
      memoryAdaptation: {
        feedbackCount: Math.floor(Math.random() * 8) + 1,
        learnedWeights: { clarity: 0.95, compliance: 0.98, rigor: 0.92 },
        recentAdjustments: ['Adopted stricter POPIA PII checks', 'Incorporated latest school budget template format'],
      },
      logs: [
        { at: new Date().toISOString(), level: 'info', message: `Sandbox initialized in secure container isolation for ${agent.id}` },
        { at: new Date().toISOString(), level: 'success', message: 'Ready for autonomous task execution and review board submission.' }
      ],
    });
  }
}

export function getAllSandboxes(): AgentSandbox[] {
  initSandboxes();
  return Array.from(sandboxes.values());
}

export function getSandbox(agentId: string): AgentSandbox | undefined {
  initSandboxes();
  return sandboxes.get(agentId);
}

export function logSandboxEvent(agentId: string, level: 'info' | 'warn' | 'error' | 'success', message: string) {
  initSandboxes();
  const sbx = sandboxes.get(agentId);
  if (!sbx) return;
  sbx.logs.unshift({ at: new Date().toISOString(), level, message });
  if (sbx.logs.length > 50) sbx.logs.pop();
  sbx.metrics.lastActive = new Date().toISOString();
}
