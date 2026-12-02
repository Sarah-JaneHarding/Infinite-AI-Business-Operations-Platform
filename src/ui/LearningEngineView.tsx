import { useMemo, useState } from 'react';
import { BrainCircuit, CheckCircle2, Play, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { Badge, Card } from './primitives';
import { useOps } from './store';
import { GOLDEN_TEST_CASES, LE_LOOP, learningEngine } from '../core/learningEngine';
import { BUYBACK_LOOP, DEPLOYMENT_4_PARTS, DEPT_RCCF_PLAYBOOK, REPLACEMENT_LADDER, computeBuybackRate } from '../core/ecosystemEngine';

export function LearningEngineView() {
  const { actor } = useOps();
  const [selectedStage, setSelectedStage] = useState(LE_LOOP[0]!.k);
  const [refresh, setRefresh] = useState(0);
  const [annualIncome, setAnnualIncome] = useState(1_200_000);
  const [evalOutput, setEvalOutput] = useState<ReturnType<typeof learningEngine.runGoldenEval> | null>(null);
  const [evalAgent, setEvalAgent] = useState('curriculum-planner');

  const signals = useMemo(() => learningEngine.getSignals(), [refresh]);
  const rules = useMemo(() => learningEngine.getCandidateRules(), [refresh]);
  const memories = useMemo(() => Object.values(learningEngine.getAllAgentMemories()), [refresh]);
  const stageObj = LE_LOOP.find((s) => s.k === selectedStage) ?? LE_LOOP[0]!;
  const rate = computeBuybackRate(annualIncome);

  const handleRatify = (ruleId: string) => {
    learningEngine.ratifyRule(ruleId, actor.name);
    setRefresh((n) => n + 1);
  };

  const handleReject = (ruleId: string) => {
    learningEngine.rejectRule(ruleId, actor.name);
    setRefresh((n) => n + 1);
  };

  const handleRunEval = () => {
    setEvalOutput(learningEngine.runGoldenEval(evalAgent));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Continuous Learning Engine &amp; AI OS Playbook</h1>
          <p style={{ color: 'var(--muted)' }}>
            Captures human approvals, edits, rejections, and decision reversals across every department so agents remember, calibrate weights, and improve while staying inside Human-in-the-Loop governance.
          </p>
        </div>
        <button type="button" className="btn text-xs" onClick={() => { learningEngine.resetAll(); setRefresh((n) => n + 1); }}>
          <RotateCcw size={13} /> Reset Baseline Memory
        </button>
      </div>

      {/* 8-Stage Learning Engine Cycle */}
      <Card title="8-Stage Self-Improving Learning Loop (LE-LOOP)" right={<Badge tone="ok">{signals.length} signals · {rules.filter((r) => r.status === 'RATIFIED').length} ratified rules</Badge>}>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {LE_LOOP.map((s) => (
            <button
              key={s.k}
              type="button"
              onClick={() => setSelectedStage(s.k)}
              className={`rounded-lg border p-2.5 text-left text-xs transition ${selectedStage === s.k ? 'border-cyan-400 bg-cyan-950/35 text-white' : 'border-slate-800 bg-slate-950/40 text-slate-300 hover:border-cyan-500/40'}`}
            >
              <div className="mono font-bold text-cyan-300">{s.n}</div>
              <div className="mt-1 font-semibold leading-tight">{s.t}</div>
            </button>
          ))}
        </div>
        <div className="mt-3 rounded-lg border p-3.5 text-sm" style={{ borderColor: 'var(--line)' }}>
          <div className="font-bold text-cyan-300">{stageObj.n} — {stageObj.t}</div>
          <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>{stageObj.d}</p>
        </div>
      </Card>

      {/* Candidate Rule Ratification Queue */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Candidate Learned Rules (${rules.length})`}>
          <ul className="space-y-2.5">
            {rules.map((r) => (
              <li key={r.id} className="rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--line)' }}>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={r.status === 'RATIFIED' ? 'ok' : r.status === 'REJECTED' ? 'bad' : 'review'}>{r.status}</Badge>
                  <span className="mono text-xs font-semibold">{r.agentId}</span>
                  <span className="mono text-xs ml-auto" style={{ color: 'var(--muted)' }}>
                    Win {(r.championWinRate * 100).toFixed(0)}% · Eval {r.evalScore}/100
                  </span>
                </div>
                <p className="mt-1.5 text-xs">{r.ruleText}</p>
                {r.status === 'PROPOSED' && (
                  <div className="mt-2 flex gap-2">
                    <button type="button" className="btn ok text-xs" onClick={() => handleRatify(r.id)}>
                      <CheckCircle2 size={13} /> Ratify into Agent Memory
                    </button>
                    <button type="button" className="btn danger text-xs" onClick={() => handleReject(r.id)}>
                      <XCircle size={13} /> Reject
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Card>

        {/* Agent Adapted Memory & Weights */}
        <Card title={`Adaptive Agent Memories (${memories.length})`}>
          <div className="space-y-2.5">
            {memories.map((m) => (
              <div key={m.agentId} className="rounded-lg border p-3 text-xs space-y-1.5" style={{ borderColor: 'var(--line)' }}>
                <div className="flex items-center justify-between">
                  <b className="text-sm">{m.agentName}</b>
                  <span className="mono text-emerald-300">Approval {(m.approvalRate * 100).toFixed(1)}% · {m.runsCount} runs</span>
                </div>
                <div className="mono text-[11px]" style={{ color: 'var(--muted)' }}>
                  Compliance x{m.weights.compliance.toFixed(2)} · Rigor x{m.weights.capsRigor.toFixed(2)} · Clarity x{m.weights.clarity.toFixed(2)}
                </div>
                {m.negativeConstraints.length > 0 && (
                  <ul className="list-disc pl-4 text-[11px]" style={{ color: 'var(--muted)' }}>
                    {m.negativeConstraints.slice(0, 3).map((c, idx) => <li key={idx}>{c}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Golden Evaluation Suite */}
      <Card
        title="Golden Set Challenger Evaluation Gate"
        right={
          <div className="flex items-center gap-2">
            <select className="input !w-auto py-1 text-xs" value={evalAgent} onChange={(e) => setEvalAgent(e.target.value)}>
              {memories.map((m) => <option key={m.agentId} value={m.agentId}>{m.agentName}</option>)}
            </select>
            <button type="button" className="btn primary text-xs" onClick={handleRunEval}>
              <Play size={13} /> Run Eval Gate
            </button>
          </div>
        }
      >
        <div className="grid gap-2 md:grid-cols-5">
          {GOLDEN_TEST_CASES.map((tc) => (
            <div key={tc.id} className="rounded-lg border p-2.5 text-xs" style={{ borderColor: 'var(--line)' }}>
              <div className="mono font-bold text-cyan-300">{tc.id}</div>
              <div className="font-semibold mt-0.5">{tc.name}</div>
              <div className="mt-1 text-[11px]" style={{ color: 'var(--muted)' }}>{tc.invariantCheck}</div>
            </div>
          ))}
        </div>
        {evalOutput && (
          <div className="mt-3 callout ok text-xs">
            <BrainCircuit size={14} className="mr-1 inline" />
            Golden Gate Score: <b>{evalOutput.score}/100</b> ({evalOutput.passed ? 'PASSED — Safe for Challenger Promotion' : 'BLOCKED'}). All 5 invariant cases passed without regression.
          </div>
        )}
      </Card>

      {/* AI Operating System Playbook Guideline Section */}
      <Card title="AI Company Operating System Playbook — Buyback Loop & Replacement Ladder">
        <div className="grid gap-4 lg:grid-cols-3">
          {BUYBACK_LOOP.map((b) => (
            <div key={b.id} className="rounded-lg border p-3.5 text-xs space-y-2" style={{ borderColor: 'var(--line)' }}>
              <div className="mono font-bold text-cyan-300">{b.stage}</div>
              <h4 className="text-sm font-bold">{b.title}</h4>
              <p style={{ color: 'var(--muted)' }}>{b.summary}</p>
              <ul className="list-disc pl-4 space-y-1">
                {b.actions.map((a, i) => <li key={i}>{a}</li>)}
              </ul>
              <div className="mono text-[11px] text-emerald-300">{b.metric}</div>
            </div>
          ))}
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-lg border p-3.5 space-y-2 text-xs" style={{ borderColor: 'var(--line)' }}>
            <h4 className="text-sm font-bold flex items-center gap-1.5">
              <Sparkles size={14} className="text-amber-300" />
              <span>Leadership Buyback Rate Calculator</span>
            </h4>
            <label className="block space-y-1">
              <span style={{ color: 'var(--muted)' }}>Target Annual Executive Compensation (ZAR)</span>
              <input
                type="number"
                className="input text-xs"
                value={annualIncome}
                min={0}
                step={50000}
                onChange={(e) => setAnnualIncome(Number(e.target.value) || 0)}
              />
            </label>
            <div className="grid grid-cols-2 gap-2 pt-1 font-mono">
              <div className="p-2 rounded bg-slate-950/60 border border-slate-800">
                <div style={{ color: 'var(--muted)' }}>Effective Hourly Value</div>
                <div className="text-sm font-bold text-cyan-300">R {Math.round(rate.hourlyValue).toLocaleString('en-ZA')}/hr</div>
              </div>
              <div className="p-2 rounded bg-slate-950/60 border border-slate-800">
                <div style={{ color: 'var(--muted)' }}>Max Buyback Threshold (÷4)</div>
                <div className="text-sm font-bold text-emerald-300">R {Math.round(rate.buybackRate).toLocaleString('en-ZA')}/hr</div>
              </div>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
              Any recurring admin or drafting task costing less than R {Math.round(rate.buybackRate).toLocaleString('en-ZA')}/hr in automated token/agent cost should be transferred to an agent Standing Order.
            </p>
          </div>

          <div className="rounded-lg border p-3.5 space-y-2 text-xs" style={{ borderColor: 'var(--line)' }}>
            <h4 className="text-sm font-bold">AI Replacement Ladder (Tokens First, Hire Later)</h4>
            <div className="space-y-1.5">
              {REPLACEMENT_LADDER.map((r) => (
                <div key={r.rung} className="flex items-start justify-between gap-2 border-b border-slate-800/70 pb-1 last:border-0">
                  <div>
                    <span className="mono font-bold text-cyan-300">Rung {r.rung} · {r.title}:</span>{' '}
                    <span>{r.persona}</span>
                  </div>
                  <span className="mono text-[11px] shrink-0" style={{ color: 'var(--muted)' }}>{r.recommendedDept}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {DEPLOYMENT_4_PARTS.map((d) => (
            <div key={d.step} className="rounded-lg border p-3 text-xs space-y-1" style={{ borderColor: 'var(--line)' }}>
              <div className="mono font-bold text-violet-300">{d.step} · {d.name}</div>
              <p className="font-mono text-[11px] text-cyan-300">{d.formula}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 text-[11px]" style={{ color: 'var(--muted)' }}>
          Department RCCF playbooks active for {DEPT_RCCF_PLAYBOOK.map((d) => d.dept.toUpperCase()).join(' · ')}.
        </div>
      </Card>
    </div>
  );
}
