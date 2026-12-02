import { useEffect, useState } from 'react';
import { Bot, CheckCircle2, Copy, ExternalLink, Layers, Play, RotateCcw, ShieldCheck, Sparkles, ToggleLeft, ToggleRight } from 'lucide-react';
import { Badge, Card } from './primitives';
import { useOps } from './store';
import { DEPARTMENTS } from '../departments';
import { customAgents, saveDef } from '../departments/custom';
import { apiFetch } from '../core/api';
import { ecosystemEngine } from '../core/ecosystemEngine';
import {
  GENTEAM_BLUEPRINTS,
  buildDepartmentLaunchInputs,
  cloneGenTeamBlueprint,
  loadGenTeamWorkspace,
  newGenTeamRunId,
  parseAndCloneGenTeamSpec,
  saveGenTeamWorkspace,
  type GenTeamBlueprint,
  type GenTeamRunRecord,
  type GenTeamWorkspaceState,
} from '../core/genteam';

function safeHttpsHref(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol === 'https:' && (u.hostname === 'genspark.ai' || u.hostname.endsWith('.genspark.ai'))) {
      return u.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function GenTeamView() {
  const { p, actor, bump, go, mode, health } = useOps();
  const [ws, setWs] = useState<GenTeamWorkspaceState>(() => loadGenTeamWorkspace());
  const [urlInput, setUrlInput] = useState(ws.workspaceUrl);
  const [labelInput, setLabelInput] = useState(ws.workspaceLabel);
  const [selectedDept, setSelectedDept] = useState(DEPARTMENTS[0]!.id);
  const [objective, setObjective] = useState('');
  const [indepRun, setIndepRun] = useState(true);
  const [busyRun, setBusyRun] = useState(false);

  // Clone specification state
  const [cloneDept, setCloneDept] = useState(DEPARTMENTS[0]!.id);
  const [specInput, setSpecInput] = useState('');
  const [notice, setNotice] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [serverApiConfigured, setServerApiConfigured] = useState<boolean>(Boolean(health?.genspark));

  useEffect(() => {
    if (mode !== 'server') return;
    apiFetch('/api/genteam/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { apiKeyConfigured?: boolean; workspaceUrl?: string; workspaceLabel?: string } | null) => {
        if (!j) return;
        setServerApiConfigured(Boolean(j.apiKeyConfigured));
        if (j.workspaceUrl) {
          setUrlInput(j.workspaceUrl);
          setLabelInput(j.workspaceLabel ?? 'Infinite-AI GenTeam Workspace');
        }
      })
      .catch(() => undefined);
  }, [mode]);

  const clonedCount = p ? customAgents(p.warehouse).length : 0;
  const safeExternalUrl = safeHttpsHref(ws.workspaceUrl);

  const handleSaveWorkspace = async () => {
    const valid = safeHttpsHref(urlInput);
    if (!valid) {
      setNotice({ tone: 'bad', text: 'Enter a valid https://genspark.ai workspace URL.' });
      return;
    }
    const next: GenTeamWorkspaceState = { ...ws, workspaceUrl: valid, workspaceLabel: labelInput.trim() || 'Infinite-AI GenTeam Workspace' };
    setWs(next);
    saveGenTeamWorkspace(next);

    if (mode === 'server') {
      try {
        const res = await apiFetch('/api/genteam/workspace', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ workspaceUrl: valid, workspaceLabel: next.workspaceLabel }),
        });
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(j.error ?? `HTTP ${res.status}`);
      } catch (e) {
        setNotice({ tone: 'bad', text: (e as Error).message });
        return;
      }
    }
    setNotice({ tone: 'ok', text: `Genspark workspace updated to ${valid}.` });
  };

  const handleRunDepartment = async () => {
    if (!p) return;
    const dept = DEPARTMENTS.find((d) => d.id === selectedDept);
    if (!dept) return;
    setBusyRun(true);
    setNotice(null);
    try {
      const customInDept = customAgents(p.warehouse, dept.id);
      const agentsToRun = [...dept.agents, ...customInDept].slice(0, 4);
      const inputsByAgent = buildDepartmentLaunchInputs(dept.id, objective);
      const artefactIds: string[] = [];
      const agentIdsUsed: string[] = [];

      for (const ag of agentsToRun) {
        const baseInputs = inputsByAgent[ag.id] ?? Object.fromEntries(ag.inputs.filter((i) => i.required).map((i) => [i.key, objective.trim() || `Run ${dept.name}`]));
        const art = await p.runAgent(ag, baseInputs, actor, {
          meta: {
            genteamPod: GENTEAM_BLUEPRINTS.find((b) => b.recommendedDept === dept.id)?.pod ?? 'GenTeam Pod',
            taskName: `${dept.name} GenTeam Dispatch`,
            independentMode: String(indepRun),
          },
        });
        await p.submitForReview(art.id, actor);
        artefactIds.push(art.id);
        agentIdsUsed.push(ag.id);

        if (indepRun) {
          ecosystemEngine.recordDecision({
            agentId: ag.id,
            agentName: ag.name,
            dept: dept.id,
            taskName: `GenTeam Pod Dispatch · ${dept.name}`,
            artefactId: art.id,
            artefactTitle: art.title,
            actorId: actor.id,
            actorName: actor.name,
            summary: `GenTeam orchestration run in ${dept.name} produced draft "${art.title}" (auditable & reversible).`,
            inputsSnapshot: baseInputs,
          });
        }
      }

      const podId = ws.podAssignments[dept.id] ?? GENTEAM_BLUEPRINTS[0]!.id;
      const podName = GENTEAM_BLUEPRINTS.find((b) => b.id === podId)?.pod ?? 'GenTeam Orchestrator Pod';
      const rec: GenTeamRunRecord = {
        id: newGenTeamRunId(),
        deptId: dept.id,
        deptName: dept.name,
        podName,
        objective: objective.trim() || `Autonomous department cycle for ${dept.name}`,
        workspaceUrl: ws.workspaceUrl,
        artefactIds,
        agentIdsUsed,
        executedBy: actor.name,
        independent: indepRun,
        status: 'COMPLETED',
        at: new Date().toISOString(),
      };

      const nextWs = { ...ws, runs: [rec, ...ws.runs] };
      setWs(nextWs);
      saveGenTeamWorkspace(nextWs);

      if (mode === 'server') {
        await apiFetch('/api/genteam/run-department', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ deptId: dept.id, objective: rec.objective, podName }),
        }).catch(() => undefined);
      }
      bump();
      setNotice({ tone: 'ok', text: `${dept.name} executed via ${podName}: ${artefactIds.length} validated draft artefact(s) created and logged.` });
    } catch (e) {
      setNotice({ tone: 'bad', text: (e as Error).message });
    } finally {
      setBusyRun(false);
    }
  };

  const handleReversePodRun = async (run: GenTeamRunRecord) => {
    if (!p) return;
    for (const artId of run.artefactIds) {
      await p.reverseArtefact(artId, actor, `Reversed GenTeam pod run ${run.id}`).catch(() => undefined);
    }
    const matchingDecisions = ecosystemEngine.getDecisions().filter((d) => d.artefactId && run.artefactIds.includes(d.artefactId));
    for (const d of matchingDecisions) {
      ecosystemEngine.reverseDecision(d.id, actor.name, `Reversed GenTeam run (${run.deptName})`);
    }
    const nextWs: GenTeamWorkspaceState = {
      ...ws,
      runs: ws.runs.map((r) => (r.id === run.id ? { ...r, status: 'REVERSED' } : r)),
    };
    setWs(nextWs);
    saveGenTeamWorkspace(nextWs);
    bump();
    setNotice({ tone: 'ok', text: `Reversed ${run.deptName} GenTeam dispatch and logged rollback signals.` });
  };

  const handleCloneBlueprint = async (bp: GenTeamBlueprint) => {
    if (!p) return;
    try {
      const saved = await cloneGenTeamBlueprint(p.warehouse, bp, cloneDept || bp.recommendedDept, actor.id);
      await p.ledger.append({
        orgId: p.orgId,
        actor: actor.id,
        action: 'genteam.contract.cloned',
        subject: saved.id,
        detail: { blueprint: bp.id, dept: saved.dept, name: saved.name },
      });
      bump();
      setNotice({ tone: 'ok', text: `Cloned "${saved.name}" into ${saved.dept.toUpperCase()} department (${saved.id}).` });
    } catch (e) {
      setNotice({ tone: 'bad', text: (e as Error).message });
    }
  };

  const handleCloneSpec = async () => {
    if (!p) return;
    try {
      const def = parseAndCloneGenTeamSpec(specInput, cloneDept, actor.id);
      await saveDef(p.warehouse, def);
      await p.ledger.append({
        orgId: p.orgId,
        actor: actor.id,
        action: 'genteam.spec.cloned',
        subject: def.id,
        detail: { dept: def.dept, name: def.name },
      });
      bump();
      setSpecInput('');
      setNotice({ tone: 'ok', text: `Cloned GenTeam contract spec "${def.name}" into ${def.dept.toUpperCase()}. Ready in Contracts & Department workspace.` });
    } catch (e) {
      setNotice({ tone: 'bad', text: (e as Error).message });
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Genspark Workspace &amp; GenTeam Hub</h1>
          <p style={{ color: 'var(--muted)' }}>
            Connect your Genspark workspace app, run GenTeam agent pods across any of the 16 departments, or clone GenTeam contracts directly into verified Infinite-AI agent contracts.
          </p>
        </div>
        {safeExternalUrl && (
          <a href={safeExternalUrl} target="_blank" rel="noopener noreferrer" className="btn primary text-xs">
            <ExternalLink size={14} /> Open Genspark Workspace
          </a>
        )}
      </div>

      {notice && (
        <div role="status" className={`callout ${notice.tone === 'ok' ? 'ok' : 'warn'}`}>
          {notice.text}
        </div>
      )}

      {/* Workspace Connection */}
      <Card
        title="Genspark Workspace Connection"
        right={<Badge tone={serverApiConfigured ? 'ok' : 'info'}>{serverApiConfigured ? 'GENSPARK_API_KEY configured on server' : 'Sandbox Bridge Active'}</Badge>}
      >
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-semibold">Genspark Workspace URL</span>
            <input className="input" value={urlInput} onChange={(e) => setUrlInput(e.target.value)} placeholder="https://www.genspark.ai/..." />
          </label>
          <label className="space-y-1 text-sm">
            <span className="font-semibold">Workspace Label</span>
            <input className="input" value={labelInput} onChange={(e) => setLabelInput(e.target.value)} placeholder="Infinite-AI GenTeam Workspace" />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" className="btn primary text-xs" onClick={() => void handleSaveWorkspace()}>
            <ShieldCheck size={14} /> Save Workspace Binding
          </button>
          <span className="text-xs" style={{ color: 'var(--muted)' }}>
            {clonedCount} custom / cloned agent contract(s) currently active · API keys stay strictly in server environment variables.
          </span>
        </div>
      </Card>

      {/* Run a Department with GenTeam */}
      <Card title="Run Any Department with a GenTeam Pod" right={<Badge tone="review">16 Departments</Badge>}>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="font-semibold">Target Department</span>
            <select className="input" value={selectedDept} onChange={(e) => setSelectedDept(e.target.value)}>
              {DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.agents.length} agents)
                </option>
              ))}
            </select>
          </label>
          <div className="flex items-end pb-1">
            <button type="button" className={`btn text-xs ${indepRun ? 'ok' : ''}`} onClick={() => setIndepRun(!indepRun)}>
              {indepRun ? <ToggleRight size={15} /> : <ToggleLeft size={15} />}
              <span>{indepRun ? 'Independent Execution (Reversible)' : 'Standard Draft Staging'}</span>
            </button>
          </div>
          <label className="space-y-1 text-sm md:col-span-2">
            <span className="font-semibold">Department Brief / Playbook Objective (Zero Learner PII)</span>
            <textarea
              className="textarea"
              rows={2}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="e.g. Execute weekly Buyback Loop triage, generate CAPS Term 2 pacing draft, or audit R4,000/mo unit economics..."
            />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn primary text-xs" disabled={busyRun || !p} onClick={() => void handleRunDepartment()}>
            <Play size={14} /> {busyRun ? 'Running Department Pod…' : 'Dispatch GenTeam Department Run'}
          </button>
          <button type="button" className="btn text-xs" onClick={() => go({ name: 'dept', id: selectedDept })}>
            Open {DEPARTMENTS.find((d) => d.id === selectedDept)?.name} Department →
          </button>
        </div>

        {ws.runs.length > 0 && (
          <div className="mt-4 space-y-2">
            <h3 className="text-sm font-semibold">Recent GenTeam Department Runs ({ws.runs.length})</h3>
            <ul className="space-y-2">
              {ws.runs.slice(0, 8).map((r) => (
                <li key={r.id} className="rounded-lg border p-3 text-sm" style={{ borderColor: 'var(--line)' }}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={r.status === 'REVERSED' ? 'bad' : 'ok'}>{r.status}</Badge>
                    <b>{r.deptName}</b>
                    <span className="mono text-xs" style={{ color: 'var(--muted)' }}>{r.podName} · {r.artefactIds.length} draft(s) · {r.at.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>{r.objective}</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button type="button" className="btn text-xs" onClick={() => go({ name: 'board' })}>Review Board</button>
                    {r.status !== 'REVERSED' && (
                      <button type="button" className="btn danger text-xs" onClick={() => void handleReversePodRun(r)}>
                        <RotateCcw size={13} /> Reverse Department Run
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Card>

      {/* Clone Pre-Built GenTeam Agent Contracts */}
      <Card
        title="Clone GenTeam Agent Contracts"
        right={
          <div className="flex items-center gap-2 text-xs">
            <span style={{ color: 'var(--muted)' }}>Target Dept:</span>
            <select className="input !w-auto py-1 text-xs" value={cloneDept} onChange={(e) => setCloneDept(e.target.value)}>
              {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        }
      >
        <p className="mb-3 text-sm" style={{ color: 'var(--muted)' }}>
          Clone ready-made GenTeam role contracts into any department. Every cloned agent inherits Infinite-AI POPIA guardrails, contract verification, and full reversibility.
        </p>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {GENTEAM_BLUEPRINTS.map((bp) => (
            <div key={bp.id} className="rounded-xl border p-3.5 flex flex-col justify-between gap-3" style={{ borderColor: 'var(--line)' }}>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs" style={{ color: 'var(--muted)' }}>
                  <span className="font-mono font-semibold text-cyan-300">{bp.pod}</span>
                  <span>default: {bp.recommendedDept}</span>
                </div>
                <h4 className="font-bold text-sm flex items-center gap-1.5">
                  <Bot size={14} className="text-violet-300" />
                  <span>{bp.roleTitle}</span>
                </h4>
                <p className="text-xs" style={{ color: 'var(--muted)' }}>{bp.summary}</p>
                <p className="text-[11px] font-mono text-emerald-300">purpose: {bp.purpose}</p>
              </div>
              <button type="button" className="btn primary text-xs w-full" onClick={() => void handleCloneBlueprint(bp)}>
                <Copy size={13} /> Clone into {cloneDept.toUpperCase()}
              </button>
            </div>
          ))}
        </div>
      </Card>

      {/* Import Custom GenTeam JSON or Text Spec */}
      <Card title="Clone Custom GenTeam JSON or Contract Spec">
        <p className="mb-2 text-sm" style={{ color: 'var(--muted)' }}>
          Paste a GenTeam agent contract (JSON or key-value text with <code>Name:</code>, <code>Summary:</code>, <code>Purpose:</code>, <code>Inputs:</code>) to validate and clone it directly into <b>{cloneDept.toUpperCase()}</b>.
        </p>
        <textarea
          className="textarea font-mono text-xs"
          rows={5}
          value={specInput}
          onChange={(e) => setSpecInput(e.target.value)}
          placeholder={'{\n  "name": "GenTeam Curriculum Alignment Verifier",\n  "summary": "Cross-checks CAPS pacing against Grade 5 Maths ATP milestones.",\n  "purpose": "curriculum_design",\n  "inputs": ["Term Focus", "Grade Level"]\n}'}
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="btn primary text-xs" disabled={!specInput.trim() || !p} onClick={() => void handleCloneSpec()}>
            <Layers size={14} /> Validate &amp; Clone Contract into {cloneDept.toUpperCase()}
          </button>
          <button type="button" className="btn text-xs" onClick={() => go({ name: 'contracts' })}>
            <CheckCircle2 size={14} /> View Agent Contracts Register
          </button>
          <button type="button" className="btn text-xs" onClick={() => go({ name: 'dept', id: cloneDept })}>
            <Sparkles size={14} /> Open Target Department
          </button>
        </div>
      </Card>
    </div>
  );
}
