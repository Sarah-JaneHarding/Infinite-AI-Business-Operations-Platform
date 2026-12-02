import { useEffect, useState, useCallback } from 'react';
import { GitBranch, MessageSquare, Send, CheckCircle2, XCircle, Bot, Cpu } from 'lucide-react';
import { Badge, Card } from './primitives';
import { apiFetch } from '../core/api';
import type { AgentMessage, AgentHandoff } from '../core/handoffs';
import { useOps } from './store';
import { AGENTS } from '../departments';

interface CooAssignment {
  id: string;
  assignee: string;
  title: string;
  details: string;
  status: 'ASSIGNED' | 'IN_PROGRESS' | 'SUBMITTED_FOR_REVIEW' | 'COMPLETED';
  assignedAt: string;
}

export function HandoffsView() {
  const { mode, actor } = useOps();
  const [messages, setMessages] = useState<AgentMessage[]>([]);
  const [handoffs, setHandoffs] = useState<AgentHandoff[]>([]);
  const [assignments, setAssignments] = useState<CooAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);

  // New message form state
  const [fromAgent, setFromAgent] = useState(AGENTS[0]?.id ?? 'OPS-EXEC-01');
  const [toAgent, setToAgent] = useState(AGENTS[1]?.id ?? 'OPS-FIN-01');
  const [subject, setSubject] = useState('');
  const [content, setContent] = useState('');

  // COO Task Assignment form state
  const [assignee, setAssignee] = useState('OPS-FIN-01');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDetails, setTaskDetails] = useState('');

  const load = useCallback(async () => {
    try {
      const [r1, r2] = await Promise.all([
        apiFetch('/api/handoffs'),
        apiFetch('/api/coo/assignments')
      ]);
      if (!r1.ok || !r2.ok) throw new Error('Failed to load data');
      const data1 = (await r1.json()) as { messages: AgentMessage[]; handoffs: AgentHandoff[] };
      const data2 = (await r2.json()) as { assignments: CooAssignment[] };
      setMessages(data1.messages);
      setHandoffs(data1.handoffs);
      setAssignments(data2.assignments);
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (mode !== 'server') return;
    void load();
  }, [load, mode]);

  const sendMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !content.trim()) return;
    try {
      const r = await apiFetch('/api/handoffs/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ fromAgentId: fromAgent, toAgentId: toAgent, subject, content }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setSubject('');
      setContent('');
      setMsg({ tone: 'ok', text: 'Inter-agent message dispatched successfully.' });
      await load();
    } catch (err) {
      setMsg({ tone: 'bad', text: (err as Error).message });
    }
  };

  const assignCooTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !taskDetails.trim()) return;
    try {
      const r = await apiFetch('/api/coo/assign', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ assignee, title: taskTitle, details: taskDetails }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setTaskTitle('');
      setTaskDetails('');
      setMsg({ tone: 'ok', text: `COO Orchestrator successfully assigned task to ${assignee}.` });
      await load();
    } catch (err) {
      setMsg({ tone: 'bad', text: (err as Error).message });
    }
  };

  const reviewHandoff = async (id: string, status: 'APPROVED_HANDOFF' | 'REJECTED_HANDOFF') => {
    try {
      const r = await apiFetch(`/api/handoffs/${id}/review`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ status, reviewer: actor.name }),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      setMsg({ tone: 'ok', text: `Handoff ${status === 'APPROVED_HANDOFF' ? 'approved' : 'rejected'} by ${actor.name}.` });
      await load();
    } catch (err) {
      setMsg({ tone: 'bad', text: (err as Error).message });
    }
  };

  if (mode !== 'server') return <Card title="Agent Handoffs & Communications"><p className="text-sm">Agent communications require the server running.</p></Card>;
  if (loading) return <div className="p-4">Loading agent communications…</div>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Inter-Agent Communication, Handoffs & COO Task Assignment</h1>
        <p style={{ color: 'var(--muted)' }}>The COO Orchestrator assigns tasks directly to specialist employee agents or the CEO. Agents communicate in real time and hand off approved proposals across departments.</p>
      </div>

      {msg && <div role="status" className={`callout ${msg.tone === 'ok' ? 'ok' : 'warn'}`}>{msg.text}</div>}

      {/* COO Task Assignments Section */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`COO Task Assignments (${assignments.length})`}>
          {!assignments.length ? <p className="text-sm" style={{ color: 'var(--muted)' }}>No active COO assignments.</p> : (
            <div className="space-y-3">
              {assignments.map((a) => (
                <div key={a.id} className="card p-3 space-y-2 border border-indigo-200 bg-indigo-50/30">
                  <div className="flex items-center justify-between">
                    <Badge tone={a.status === 'COMPLETED' ? 'ok' : 'draft'}>{a.status}</Badge>
                    <span className="mono text-xs" style={{ color: 'var(--muted)' }}>{a.assignedAt.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">{a.title}</h4>
                    <p className="text-xs text-slate-700 mt-1">{a.details}</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-mono font-bold">
                      Assigned To: {a.assignee}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Assign Task Form */}
        <Card title="COO Agent: Assign Task to Employee or CEO">
          <form onSubmit={assignCooTask} className="space-y-3">
            <label className="space-y-1 text-xs font-semibold block">
              <span>Assignee (Specialist Agent ID or CEO)</span>
              <select className="input text-xs" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
                <option value="CEO">CEO / Founder (Executive Review)</option>
                {AGENTS.map((a) => <option key={a.id} value={a.id}>{a.id}: {a.name} ({a.dept})</option>)}
              </select>
            </label>
            <label className="space-y-1 text-xs font-semibold block">
              <span>Task Title</span>
              <input className="input text-xs" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="e.g. Audit Term 3 curriculum pacing" />
            </label>
            <label className="space-y-1 text-xs font-semibold block">
              <span>Task Details & Constraints</span>
              <textarea className="input text-xs h-20" value={taskDetails} onChange={(e) => setTaskDetails(e.target.value)} placeholder="Specify parameters, constraints, and expected output..." />
            </label>
            <button type="submit" className="btn primary w-full text-xs"><Cpu size={14} className="inline mr-1" /> COO Agent Assign Task</button>
          </form>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Task Handoffs */}
        <Card title={`Pending & Approved Handoffs (${handoffs.length})`}>
          {!handoffs.length ? <p className="text-sm" style={{ color: 'var(--muted)' }}>No active handoffs.</p> : (
            <div className="space-y-3">
              {handoffs.map((h) => (
                <div key={h.id} className="card p-3 space-y-2 border border-slate-200">
                  <div className="flex items-center justify-between">
                    <Badge tone={h.status === 'APPROVED_HANDOFF' ? 'ok' : h.status === 'REJECTED_HANDOFF' ? 'bad' : 'draft'}>{h.status}</Badge>
                    <span className="mono text-xs" style={{ color: 'var(--muted)' }}>{h.at.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900">{h.title}</h4>
                    <p className="text-xs text-slate-700 mt-1">{h.description}</p>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span>From: <b>{h.fromAgentId}</b></span>
                    <span>→</span>
                    <span>To: <b>{h.toAgentId}</b></span>
                  </div>
                  {h.note && <div className="text-xs italic text-slate-600 bg-slate-50 p-1.5 rounded">{h.note}</div>}
                  {h.status === 'PENDING_REVIEW' && (
                    <div className="flex gap-2 pt-1">
                      <button className="btn ok text-xs py-1" onClick={() => reviewHandoff(h.id, 'APPROVED_HANDOFF')}><CheckCircle2 size={13} /> Approve Handoff</button>
                      <button className="btn danger text-xs py-1" onClick={() => reviewHandoff(h.id, 'REJECTED_HANDOFF')}><XCircle size={13} /> Reject</button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Dispatch Inter-Agent Message */}
        <Card title="Dispatch Agent Message or Handoff">
          <form onSubmit={sendMsg} className="space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <label className="space-y-1 text-xs font-semibold">
                <span>From Agent</span>
                <select className="input text-xs" value={fromAgent} onChange={(e) => setFromAgent(e.target.value)}>
                  {AGENTS.map((a) => <option key={a.id} value={a.id}>{a.id}: {a.name}</option>)}
                </select>
              </label>
              <label className="space-y-1 text-xs font-semibold">
                <span>To Agent / Recipient</span>
                <select className="input text-xs" value={toAgent} onChange={(e) => setToAgent(e.target.value)}>
                  <option value="COO_ORCHESTRATOR">COO Orchestrator</option>
                  <option value="BROADCAST_ALL">Broadcast to All Agents</option>
                  {AGENTS.map((a) => <option key={a.id} value={a.id}>{a.id}: {a.name}</option>)}
                </select>
              </label>
            </div>
            <label className="space-y-1 text-xs font-semibold block">
              <span>Subject</span>
              <input className="input text-xs" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Compliance review request" />
            </label>
            <label className="space-y-1 text-xs font-semibold block">
              <span>Message & Context</span>
              <textarea className="input text-xs h-20" value={content} onChange={(e) => setContent(e.target.value)} placeholder="Provide detailed task instructions or data payload..." />
            </label>
            <button type="submit" className="btn primary w-full text-xs"><Send size={14} className="inline mr-1" /> Dispatch Message Across Agent Bus</button>
          </form>
        </Card>
      </div>

      {/* Message History */}
      <Card title={`Agent Communication Bus History (${messages.length})`}>
        {!messages.length ? <p className="text-sm" style={{ color: 'var(--muted)' }}>No messages recorded.</p> : (
          <div className="space-y-2">
            {messages.map((m) => (
              <div key={m.id} className="p-3 rounded-lg border bg-slate-50/50 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Badge tone="info"><MessageSquare size={10} className="inline mr-1" />{m.fromAgentId}</Badge>
                    <span>→</span>
                    <Badge tone="info">{m.toAgentId}</Badge>
                    <span className="font-bold text-slate-900">{m.subject}</span>
                  </div>
                  <span className="mono text-[10px] text-slate-500">{m.timestamp.slice(0, 16).replace('T', ' ')}</span>
                </div>
                <p className="text-slate-700">{m.content}</p>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
