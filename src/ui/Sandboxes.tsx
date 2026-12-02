import { useEffect, useState, useCallback } from 'react';
import { Bot, Cpu, Database, ShieldCheck, Terminal, Zap, RefreshCw } from 'lucide-react';
import { Badge, Card } from './primitives';
import { apiFetch } from '../core/api';
import type { AgentSandbox } from '../core/sandboxes';
import { useOps } from './store';

export function SandboxesView() {
  const { mode } = useOps();
  const [sandboxes, setSandboxes] = useState<AgentSandbox[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await apiFetch('/api/sandboxes');
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const data = (await r.json()) as { sandboxes: AgentSandbox[] };
      setSandboxes(data.sandboxes);
      if (!selectedAgent && data.sandboxes.length > 0) {
        setSelectedAgent(data.sandboxes[0].agentId);
      }
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [selectedAgent]);

  useEffect(() => {
    if (mode !== 'server') return;
    void load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load, mode]);

  if (mode !== 'server') return <Card title="Live Agent Sandboxes"><p className="text-sm">Agent sandboxes require the server running. Start with <code>npm run dev</code>.</p></Card>;
  if (loading) return <div className="p-4">Loading secure sandboxes…</div>;

  const current = sandboxes.find((s) => s.agentId === selectedAgent) || sandboxes[0];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Live Agent Sandboxes & Sandboxing</h1>
        <p style={{ color: 'var(--muted)' }}>Each of the specialist agents runs in an isolated container sandbox with strict resource limits, network isolation, machine learning memory adaptation, and review board submission pipelines.</p>
      </div>

      {msg && <div role="status" className="callout warn">{msg}</div>}

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Agent List */}
        <div className="card p-3 lg:col-span-1 space-y-2 max-h-[650px] overflow-y-auto">
          <div className="flex items-center justify-between border-b pb-2 mb-2">
            <h3 className="font-bold text-sm">Active Sandboxes ({sandboxes.length})</h3>
            <button className="btn text-xs py-1 px-2" onClick={load}><RefreshCw size={12} className="inline mr-1" /> Refresh</button>
          </div>
          <div className="space-y-1.5">
            {sandboxes.map((s) => {
              const on = s.agentId === current?.agentId;
              return (
                <button
                  key={s.agentId}
                  className={`w-full text-left p-2.5 rounded-lg border transition ${on ? 'bg-indigo-50 border-indigo-300 font-semibold' : 'bg-white border-slate-200 hover:bg-slate-50'}`}
                  onClick={() => setSelectedAgent(s.agentId)}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{s.agentId}</span>
                    <Badge tone={s.status === 'IDLE' ? 'ok' : 'draft'}>{s.status}</Badge>
                  </div>
                  <div className="text-xs text-slate-600 truncate mt-0.5">{s.agentName}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Sandbox Detail & Logs */}
        {current && (
          <div className="card p-4 lg:col-span-2 space-y-4">
            <div className="flex flex-wrap items-center justify-between border-b pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold">{current.agentId}: {current.agentName}</h2>
                  <Badge tone="info">{current.departmentId}</Badge>
                </div>
                <p className="text-xs text-slate-600">Sandbox ID: <span className="mono">{current.id}</span> · Memory Limit: {current.sandboxProfile.memoryLimitMb}MB · CPU: {current.sandboxProfile.cpuCores} Core</p>
              </div>
              <Badge tone={current.status === 'IDLE' ? 'ok' : 'draft'}>{current.status}</Badge>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-slate-50 border p-2.5 text-center">
                <div className="text-[10px] uppercase font-bold text-slate-500">Total Runs</div>
                <div className="text-lg font-black text-indigo-600">{current.metrics.totalRuns}</div>
              </div>
              <div className="rounded-lg bg-slate-50 border p-2.5 text-center">
                <div className="text-[10px] uppercase font-bold text-slate-500">Success Rate</div>
                <div className="text-lg font-black text-emerald-600">{(current.metrics.successRate * 100).toFixed(1)}%</div>
              </div>
              <div className="rounded-lg bg-slate-50 border p-2.5 text-center">
                <div className="text-[10px] uppercase font-bold text-slate-500">Avg Latency</div>
                <div className="text-lg font-black text-violet-600">{current.metrics.avgLatencyMs}ms</div>
              </div>
            </div>

            {/* ML Memory Adaptation */}
            <div className="rounded-lg bg-indigo-950 text-white p-3 space-y-2">
              <div className="flex items-center gap-2 font-bold text-xs text-indigo-200">
                <Zap size={14} className="text-amber-400" />
                <span>Machine Learning & Adaptive Memory State</span>
              </div>
              <p className="text-xs text-indigo-100">
                This agent remembers previous human edits, approval notes, and rejections. Feedback count: <b>{current.memoryAdaptation.feedbackCount}</b>.
              </p>
              <div className="text-[11px] space-y-1 bg-indigo-900/60 p-2 rounded border border-indigo-800">
                <div className="font-semibold text-indigo-300">Recent Memory Adjustments:</div>
                {current.memoryAdaptation.recentAdjustments.map((adj, i) => (
                  <div key={i} className="text-slate-200">• {adj}</div>
                ))}
              </div>
            </div>

            {/* Live Container Logs */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span className="flex items-center gap-1.5"><Terminal size={14} className="text-slate-500" /> Container Execution Log Stream</span>
                <span className="mono text-[10px] text-slate-500">Isolated Sandbox</span>
              </div>
              <div className="rounded-lg bg-slate-900 text-slate-200 p-3 mono text-xs h-48 overflow-y-auto space-y-1.5">
                {current.logs.map((l, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-slate-500 text-[10px]">{l.at.slice(11, 19)}</span>
                    <span className={`px-1 rounded text-[10px] ${l.level === 'success' ? 'bg-emerald-950 text-emerald-400' : l.level === 'error' ? 'bg-rose-950 text-rose-400' : 'bg-slate-800 text-slate-300'}`}>
                      {l.level}
                    </span>
                    <span className="flex-1">{l.message}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
