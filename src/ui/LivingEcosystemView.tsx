import { useMemo, useState } from 'react';
import { Activity, ArrowRight, Bot, BrainCircuit, CheckCircle2, ClipboardCheck, Cpu, Database, GitBranch, Layers, RotateCcw, ScrollText, ShieldCheck, Sparkles, ToggleLeft, ToggleRight } from 'lucide-react';
import { Badge, Card } from './primitives';
import { useOps } from './store';
import { AGENTS, DEPARTMENTS } from '../departments';
import { customAgents } from '../departments/custom';
import { learningEngine } from '../core/learningEngine';
import { ecosystemEngine, type IndependentDecisionRecord } from '../core/ecosystemEngine';
import { listDocuments } from '../core/documents';
import { loadGenTeamWorkspace } from '../core/genteam';

export function LivingEcosystemView() {
  const { p, actor, bump, go, tick, canSoloActivate } = useOps();
  const [refresh, setRefresh] = useState(0);
  const [globalIndep, setGlobalIndep] = useState(() => ecosystemEngine.isGlobalIndependent());
  const [reverseNotes, setReverseNotes] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);

  const stats = useMemo(() => {
    void tick;
    void refresh;
    const arts = p?.artefacts() ?? [];
    const custom = p ? customAgents(p.warehouse) : [];
    const docs = p ? listDocuments(p.warehouse) : [];
    const brainFacts = p?.brain.all ?? [];
    const ledgerCount = p?.ledger.all.length ?? 0;
    const decisions = ecosystemEngine.getDecisions();
    const localOrders = ecosystemEngine.getOrders();
    const signals = learningEngine.getSignals();
    const rules = learningEngine.getCandidateRules();
    const workspace = loadGenTeamWorkspace();
    return { arts, custom, docs, brainFacts, ledgerCount, decisions, localOrders, signals, rules, workspace };
  }, [p, tick, refresh]);

  const toggleGlobalIndep = () => {
    const next = !globalIndep;
    ecosystemEngine.setGlobalIndependent(next);
    setGlobalIndep(next);
    setNotice(next ? 'Ecosystem Autonomous Decision mode switched ON. Every independent run remains audited and one-click reversible.' : 'Ecosystem Autonomous Decision mode switched OFF.');
  };

  const handleRatify = (d: IndependentDecisionRecord) => {
    ecosystemEngine.ratifyDecision(d.id, actor.name, 'Ratified inside Living Ecosystem Control Centre');
    setRefresh((n) => n + 1);
    setNotice(`Ratified decision "${d.taskName}" and reinforced Learning Engine exemplar memory.`);
  };

  const handleReverse = async (d: IndependentDecisionRecord) => {
    const reason = (reverseNotes[d.id] ?? '').trim() || 'Reversed during live ecosystem governance check';
    ecosystemEngine.reverseDecision(d.id, actor.name, reason);
    if (p && d.artefactId) {
      await p.reverseArtefact(d.artefactId, actor, reason).catch(() => undefined);
    }
    setRefresh((n) => n + 1);
    bump();
    setNotice(`Decision "${d.taskName}" cleanly reversed and logged in the immutable ledger.`);
  };

  const inReview = stats.arts.filter((a) => a.status === 'IN_REVIEW').length;
  const ratified = stats.arts.filter((a) => a.status === 'RATIFIED' || a.status === 'INGESTED').length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Living Business Ecosystem</h1>
          <p style={{ color: 'var(--muted)' }}>
            Live, interconnected operations loop tying 16 departments, GenTeam pods, standing orders, guardrails, Learning Engine, Infinite Brain, Review Board, and Data Warehouse into one auditable system.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={`btn text-xs ${globalIndep ? 'ok' : ''}`} onClick={toggleGlobalIndep}>
            {globalIndep ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
            <span>{globalIndep ? 'Independent Swarm: ON' : 'Independent Swarm: OFF'}</span>
          </button>
          <button type="button" className="btn primary text-xs" onClick={() => go({ name: 'showcase' })}>
            <Sparkles size={14} /> Education Showcase
          </button>
        </div>
      </div>

      {notice && <div role="status" className="callout ok">{notice}</div>}

      {/* Organ Health Topology Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button type="button" className="card p-3.5 text-left hover:border-cyan-400 transition" onClick={() => go({ name: 'contracts' })}>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
            <span>16 DEPARTMENTS &amp; AGENTS</span>
            <Bot size={15} className="text-cyan-300" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono">{AGENTS.length + stats.custom.length}</div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>{DEPARTMENTS.length} departments · {stats.custom.length} cloned GenTeam agents</div>
        </button>

        <button type="button" className="card p-3.5 text-left hover:border-cyan-400 transition" onClick={() => go({ name: 'autonomy' })}>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
            <span>STANDING ORDERS &amp; SWARM</span>
            <Cpu size={15} className="text-violet-300" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono">{stats.localOrders.filter((o) => o.status === 'ACTIVE').length} active</div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>
            {stats.localOrders.length} draft/proposed orders · {canSoloActivate ? 'CEO solo activation on' : 'Dual sign-off'}
          </div>
        </button>

        <button type="button" className="card p-3.5 text-left hover:border-cyan-400 transition" onClick={() => go({ name: 'learning' })}>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
            <span>SELF-IMPROVING MEMORY</span>
            <BrainCircuit size={15} className="text-emerald-300" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono">{stats.rules.filter((r) => r.status === 'RATIFIED').length} rules</div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>{stats.signals.length} learning signals · {stats.brainFacts.length} Brain facts</div>
        </button>

        <button type="button" className="card p-3.5 text-left hover:border-cyan-400 transition" onClick={() => go({ name: 'warehouse' })}>
          <div className="flex items-center justify-between text-xs" style={{ color: 'var(--muted)' }}>
            <span>WAREHOUSE &amp; LEDGER</span>
            <Database size={15} className="text-amber-300" />
          </div>
          <div className="mt-1 text-2xl font-bold font-mono">{stats.docs.length} docs</div>
          <div className="text-xs" style={{ color: 'var(--muted)' }}>{stats.ledgerCount} hash-chained ledger events · {inReview} awaiting review</div>
        </button>
      </div>

      {/* Live Interconnected Nervous System Flow */}
      <Card title="Live Ecosystem Synaptic Signal Loop" right={<Badge tone="ok"><Activity size={12} className="mr-1 inline" /> Synchronized</Badge>}>
        <div className="grid gap-2 md:grid-cols-5 text-xs">
          <button type="button" className="rounded-lg border p-3 text-left hover:border-cyan-400" style={{ borderColor: 'var(--line)' }} onClick={() => go({ name: 'genteam' })}>
            <div className="mono font-bold text-cyan-300">1. Dispatch</div>
            <div className="font-semibold mt-0.5">Departments + GenTeam</div>
            <div className="mt-1" style={{ color: 'var(--muted)' }}>{stats.workspace.runs.length} GenTeam pod runs recorded</div>
          </button>
          <button type="button" className="rounded-lg border p-3 text-left hover:border-cyan-400" style={{ borderColor: 'var(--line)' }} onClick={() => go({ name: 'guardrails' })}>
            <div className="mono font-bold text-violet-300">2. Guardrails &amp; Sandboxes</div>
            <div className="font-semibold mt-0.5">POPIA §72 Filter</div>
            <div className="mt-1" style={{ color: 'var(--muted)' }}>Zero PII · Grounded numbers · Contract gate</div>
          </button>
          <button type="button" className="rounded-lg border p-3 text-left hover:border-cyan-400" style={{ borderColor: 'var(--line)' }} onClick={() => go({ name: 'board' })}>
            <div className="mono font-bold text-amber-300">3. Review &amp; Ratification</div>
            <div className="font-semibold mt-0.5">{inReview} In Review · {ratified} Ratified</div>
            <div className="mt-1" style={{ color: 'var(--muted)' }}>Approve, countersign, or reverse decisions</div>
          </button>
          <button type="button" className="rounded-lg border p-3 text-left hover:border-cyan-400" style={{ borderColor: 'var(--line)' }} onClick={() => go({ name: 'learning' })}>
            <div className="mono font-bold text-emerald-300">4. Learning Engine</div>
            <div className="font-semibold mt-0.5">8-Stage Evolution</div>
            <div className="mt-1" style={{ color: 'var(--muted)' }}>{stats.rules.filter((r) => r.status === 'PROPOSED').length} rule(s) awaiting ratification</div>
          </button>
          <button type="button" className="rounded-lg border p-3 text-left hover:border-cyan-400" style={{ borderColor: 'var(--line)' }} onClick={() => go({ name: 'brain' })}>
            <div className="mono font-bold text-rose-300">5. Infinite Brain &amp; Ledger</div>
            <div className="font-semibold mt-0.5">L0–L4 Recall</div>
            <div className="mt-1" style={{ color: 'var(--muted)' }}>Updates every next agent prompt automatically</div>
          </button>
        </div>
      </Card>

      {/* Independent Decisions Audit & Reversal Console */}
      <Card
        title={`Auditable & Reversible Autonomous Decisions (${stats.decisions.length})`}
        right={<Badge tone="info"><ShieldCheck size={12} className="mr-1 inline" /> Full Audit Trail</Badge>}
      >
        {!stats.decisions.length ? (
          <p className="text-sm" style={{ color: 'var(--muted)' }}>
            No independent decisions logged yet. Switch Independent Mode ON in any Agent Workspace or GenTeam Pod dispatch to produce auditable, reversible decisions here.
          </p>
        ) : (
          <ul className="space-y-3">
            {stats.decisions.slice(0, 15).map((d) => (
              <li key={d.id} className="rounded-lg border p-3.5 text-sm space-y-2" style={{ borderColor: 'var(--line)' }}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={d.status === 'RATIFIED' ? 'ok' : d.status === 'REVERSED' ? 'bad' : 'review'}>{d.status.replace(/_/g, ' ')}</Badge>
                  <b>{d.taskName}</b>
                  <span className="mono text-xs" style={{ color: 'var(--muted)' }}>{d.agentId} · {d.dept.toUpperCase()} · {d.createdAt.slice(0, 16).replace('T', ' ')}</span>
                </div>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>{d.summary}</p>
                <div className="rounded bg-slate-950/60 border border-slate-800 p-2 text-[11px] font-mono space-y-0.5">
                  {d.auditTrail.map((ev, idx) => (
                    <div key={idx}>
                      <span className="text-cyan-300">[{ev.at.slice(11, 19)}]</span>{' '}
                      <span className="text-amber-300">{ev.action}</span>{' '}
                      <span style={{ color: 'var(--muted)' }}>by {ev.actor}: {ev.note}</span>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {d.artefactId && (
                    <button type="button" className="btn text-xs" onClick={() => go({ name: 'studio', id: d.artefactId })}>
                      Inspect Output
                    </button>
                  )}
                  {d.status === 'EXECUTED_INDEPENDENTLY' && (
                    <button type="button" className="btn ok text-xs" onClick={() => handleRatify(d)}>
                      <CheckCircle2 size={13} /> Ratify Decision
                    </button>
                  )}
                  {d.status !== 'REVERSED' && (
                    <>
                      <input
                        className="input !w-auto min-w-[200px] flex-1 text-xs"
                        value={reverseNotes[d.id] ?? ''}
                        onChange={(e) => setReverseNotes({ ...reverseNotes, [d.id]: e.target.value })}
                        placeholder="Reversal / rollback note"
                      />
                      <button type="button" className="btn danger text-xs" onClick={() => void handleReverse(d)}>
                        <RotateCcw size={13} /> Reverse Decision
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Quick Ecosystem Links */}
      <div className="grid gap-3 md:grid-cols-3 text-xs">
        <Card title="Handoff & Sandbox Telemetry">
          <p style={{ color: 'var(--muted)' }}>Inspect cross-department handoff contracts and deterministic sandbox checks.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn text-xs" onClick={() => go({ name: 'sandboxes' })}><Cpu size={13} /> Sandboxes</button>
            <button type="button" className="btn text-xs" onClick={() => go({ name: 'handoffs' })}><GitBranch size={13} /> Handoffs</button>
          </div>
        </Card>
        <Card title="Audit Ledger & Review Board">
          <p style={{ color: 'var(--muted)' }}>Every action, draft, standing order, and reversal stays hash-chained.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn text-xs" onClick={() => go({ name: 'ledger' })}><ScrollText size={13} /> Audit Ledger</button>
            <button type="button" className="btn text-xs" onClick={() => go({ name: 'board' })}><ClipboardCheck size={13} /> Review Board</button>
          </div>
        </Card>
        <Card title="Live CEO Monitor">
          <p style={{ color: 'var(--muted)' }}>Current ecosystem status index refreshed automatically every 30s across {DEPARTMENTS.length} units.</p>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn primary text-xs" onClick={() => go({ name: 'ceo' })}>CEO Command Centre <ArrowRight size={13} /></button>
            <button type="button" className="btn text-xs" onClick={() => go({ name: 'genteam' })}><Layers size={13} /> GenTeam</button>
          </div>
        </Card>
      </div>
    </div>
  );
}
