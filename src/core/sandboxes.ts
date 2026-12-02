export interface AgentSandbox {
  id: string;
  agentId: string;
  agentName: string;
  departmentId: string;
  status: 'IDLE' | 'EXECUTING' | 'WAITING_REVIEW' | 'QUARANTINED' | 'ERROR';
  sandboxProfile: {
    memoryLimitMb: number;
    cpuCores: number;
    networkIsolated: boolean;
    timeoutMs: number;
  };
  currentTask?: {
    id: string;
    title: string;
    startedAt: string;
  };
  metrics: {
    totalRuns: number;
    successRate: number;
    avgLatencyMs: number;
    lastActive: string;
  };
  memoryAdaptation: {
    feedbackCount: number;
    learnedWeights: Record<string, number>;
    recentAdjustments: string[];
  };
  logs: { at: string; level: 'info' | 'warn' | 'error' | 'success'; message: string }[];
}
