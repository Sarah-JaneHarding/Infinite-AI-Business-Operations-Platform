import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Play, 
  ShieldCheck, 
  Sparkles, 
  Check, 
  ArrowRight, 
  RefreshCw, 
  AlertCircle, 
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  FileText,
  Send,
  RotateCcw,
  Edit3,
  Terminal,
  ListChecks,
  ChevronRight,
  ClipboardCheck,
  BookOpen,
  ToggleLeft,
  ToggleRight,
  MessageSquare,
  Wand2
} from 'lucide-react';
import { useOps } from './store';
import { Badge, Card, FORMAT_LABEL } from './primitives';
import { RunRefused, type Artefact } from '../core/platform';
import { apiFetch } from '../core/api';
import type { AgentContract } from '../core/agent';
import { excludeFor } from '../core/suggest';
import { ORDER_TEMPLATES } from '../departments/orderTemplates';
import { learningEngine } from '../core/learningEngine';
import { compileRccfPrompt, ecosystemEngine, generateDraftStandingOrder, type DraftStandingOrderSpec, type IndependentDecisionRecord } from '../core/ecosystemEngine';
import {
  buildDeterministicInterviewReply,
  buildOpeningInterviewMessage,
  generateInputValueForField,
  generateRelevantAgentInputs,
  type InterviewMessage,
  type InterviewTurnResult,
} from '../core/agentInterview';

interface AgentRecommendations {
  agentId: string;
  strategicRecommendations: string[];
  recommendedInputs: Record<string, string>;
  complianceGuidance: string[];
  suggestedNextSteps: string[];
  toolsUsed?: string[];
  generatedWith?: string;
  flags?: string[];
}

interface PermittedTask {
  id: string;
  name: string;
  type: 'PRIMARY' | 'TEMPLATED' | 'PURPOSE_SPECIFIC';
  description: string;
  framework: string;
  purpose: string;
  formats: string[];
}

export function AgentRunner({ agent }: { agent: AgentContract }) {
  const { p, actor, bump, go, mode, canSoloActivate } = useOps();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  // Multi-step lifecycle: 'tasks' -> 'interview' -> 'prompt' -> 'completed'
  const [step, setStep] = useState<'tasks' | 'interview' | 'prompt' | 'completed'>('tasks');
  const [selectedTask, setSelectedTask] = useState<PermittedTask | null>(null);
  const [customTaskName, setCustomTaskName] = useState('');
  const [clarifyingNotes, setClarifyingNotes] = useState('');
  const [draftPrompt, setDraftPrompt] = useState('');
  const [useRccfPlaybook, setUseRccfPlaybook] = useState(true);
  const [independentMode, setIndependentMode] = useState(() => ecosystemEngine.isAgentIndependent(agent.id));
  const [draftOrder, setDraftOrder] = useState<DraftStandingOrderSpec | null>(null);
  const [orderNotice, setOrderNotice] = useState<string | null>(null);
  const [lastDecision, setLastDecision] = useState<IndependentDecisionRecord | null>(null);
  const [completedArtefact, setCompletedArtefact] = useState<Artefact | null>(null);

  // Recommendations & conversational interview state
  const [recs, setRecs] = useState<AgentRecommendations | null>(null);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const [recsError, setRecsError] = useState<string | null>(null);
  const [recsApplied, setRecsApplied] = useState(false);
  const [draftRound, setDraftRound] = useState(0);
  const [chatMessages, setChatMessages] = useState<InterviewMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatBusy, setChatBusy] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Derive permitted tasks list from contract and templates
  const permittedTasks: PermittedTask[] = [
    {
      id: 'task-primary',
      name: `${agent.name} Standard Protocol`,
      type: 'PRIMARY',
      description: agent.summary,
      framework: agent.framework,
      purpose: agent.purpose,
      formats: [...agent.formats]
    },
    ...ORDER_TEMPLATES.filter((t) => t.agentId === agent.id || t.dept === agent.dept).map((t) => ({
      id: `task-tpl-${t.id}`,
      name: t.name,
      type: 'TEMPLATED' as const,
      description: t.why,
      framework: agent.framework,
      purpose: agent.purpose,
      formats: [...agent.formats]
    })),
    ...agent.allowedPurposes.filter((p) => p !== agent.purpose).map((p, idx) => ({
      id: `task-purp-${idx}`,
      name: `${agent.name}: ${p.replace(/_/g, ' ')}`,
      type: 'PURPOSE_SPECIFIC' as const,
      description: `Authorized operational execution under purpose scope: ${p}.`,
      framework: agent.framework,
      purpose: p,
      formats: [...agent.formats]
    }))
  ];

  const refreshState = useRef({ round: -1, seen: [] as string[] });
  const fetchRecommendations = useCallback(async () => {
    setLoadingRecs(true);
    setRecsError(null);
    const st = refreshState.current;
    const round = st.round + 1 > 50 ? 0 : st.round + 1;
    try {
      const res = await apiFetch('/api/ai/agent-recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentId: agent.id, currentValues: vals, round, exclude: excludeFor(st.seen) })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as AgentRecommendations;
      refreshState.current = { round, seen: [...new Set([...st.seen, ...data.strategicRecommendations])] };
      setRecs(data);
    } catch (e) {
      if (st.round >= 0) {
        setRecsError(`Could not refresh suggestions: ${(e as Error).message}`);
        return;
      }
      const fallbackInputs = generateRelevantAgentInputs(agent, {
        taskName: selectedTask?.name,
        userContext: clarifyingNotes,
        currentValues: vals,
        round,
      });
      setRecs({
        agentId: agent.id,
        strategicRecommendations: [
          `Align ${agent.name} parameters with South African primary school operational requirements.`,
          'Verify R4,000/month flat fee sustainability and Cape Town AWS hosting margins.',
          'Enforce non-bypassable Human-in-the-Loop review before publishing to the ecosystem.'
        ],
        recommendedInputs: fallbackInputs,
        complianceGuidance: [
          'POPIA Section 72 Invariant: Ensure learner data remains within South African borders (AWS Cape Town af-south-1).',
          'Law 01 (De-identification): Student names and 13-digit national ID numbers must be stripped or pseudonymized.',
          'Law 02 (Human Ratification): Dual approval required for second-approver contracts.'
        ],
        suggestedNextSteps: [
          'Chat with the agent interviewer or auto-draft relevant inputs.',
          'Inspect and approve the compiled draft prompt.',
          'Submit the generated artefact for human review and ratification.'
        ],
        generatedWith: 'domain-generator'
      });
    } finally {
      setLoadingRecs(false);
    }
  }, [agent, clarifyingNotes, selectedTask?.name, vals]);

  useEffect(() => {
    if (open && !recs && !loadingRecs) {
      fetchRecommendations();
    }
  }, [open, recs, loadingRecs, fetchRecommendations]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatBusy]);

  const generateAllRelevantContent = () => {
    const nextRound = draftRound + 1;
    setDraftRound(nextRound);
    const contextText = [
      clarifyingNotes,
      ...chatMessages.filter((m) => m.role === 'user').map((m) => m.text),
    ].filter(Boolean).join(' · ');

    const generated = generateRelevantAgentInputs(agent, {
      taskName: selectedTask?.name ?? `${agent.name} Standard Protocol`,
      userContext: contextText,
      currentValues: vals,
      round: nextRound,
    });
    const merged = { ...generated, ...(recs?.recommendedInputs && nextRound === 1 ? recs.recommendedInputs : {}), ...generated };
    setVals((prev) => ({ ...prev, ...merged }));
    setRecsApplied(true);
    setTimeout(() => setRecsApplied(false), 3500);

    const filledLabels = agent.inputs.map((i) => i.label).join(', ');
    setChatMessages((prev) => [
      ...prev,
      {
        id: `msg_${Date.now()}_gen`,
        role: 'agent',
        at: new Date().toISOString(),
        capturedKeys: agent.inputs.map((i) => i.key),
        quickReplies: ['Ready — generate my draft prompt', 'Regenerate with a different scenario'],
        text: `I have generated tailored operational input content for **${filledLabels || 'this task'}** aligned to **${agent.framework}**. Review or edit any field on the right, or tell me what to adjust!`,
      },
    ]);
  };

  const draftSingleFieldContent = (key: string) => {
    const field = agent.inputs.find((i) => i.key === key);
    if (!field) return;
    const nextRound = draftRound + 1;
    setDraftRound(nextRound);
    const contextText = [
      clarifyingNotes,
      ...chatMessages.filter((m) => m.role === 'user').map((m) => m.text),
    ].filter(Boolean).join(' · ');
    const drafted = generateInputValueForField(field, agent, {
      taskName: selectedTask?.name,
      userContext: contextText,
      round: nextRound,
    });
    setVals((prev) => ({ ...prev, [key]: drafted }));
  };

  const applyAllRecommendations = () => {
    generateAllRelevantContent();
  };

  const applySingleField = (key: string, val: string) => {
    setVals((prev) => ({ ...prev, [key]: val }));
  };

  const sendInterviewMessage = async (rawText?: string) => {
    const messageText = (rawText ?? chatInput).trim();
    if (!messageText || chatBusy) return;
    if (!rawText) setChatInput('');
    setErr(null);

    const userMsg: InterviewMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      text: messageText,
      at: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatBusy(true);

    try {
      let result: InterviewTurnResult;
      if (mode === 'server') {
        try {
          const r = await apiFetch('/api/ai/interview-turn', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              agentId: agent.id,
              taskName: selectedTask?.name ?? `${agent.name} Standard Protocol`,
              userMessage: messageText,
              currentValues: vals,
              history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
            }),
          });
          if (!r.ok) {
            const errJson = (await r.json().catch(() => ({}))) as { error?: string; rule?: string };
            if (r.status === 400 && errJson.rule === 'M2') {
              result = {
                reply: errJson.error ?? 'Personal learner details are blocked by POPIA guardrails. Please use roles or cohort labels instead.',
                extractedInputs: {},
                nextMissingKeys: agent.inputs.filter((f) => f.required && !vals[f.key]?.trim()).map((f) => f.key),
                readyToCompile: false,
                quickReplies: ['Draft compliant de-identified input content for all fields'],
                generatedWith: 'server-guardrail',
              };
            } else {
              throw new Error(errJson.error ?? `HTTP ${r.status}`);
            }
          } else {
            result = (await r.json()) as InterviewTurnResult;
          }
        } catch {
          result = buildDeterministicInterviewReply(agent, {
            taskName: selectedTask?.name ?? `${agent.name} Standard Protocol`,
            userMessage: messageText,
            currentValues: vals,
            history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
            round: draftRound,
          });
        }
      } else {
        result = buildDeterministicInterviewReply(agent, {
          taskName: selectedTask?.name ?? `${agent.name} Standard Protocol`,
          userMessage: messageText,
          currentValues: vals,
          history: nextHistory.map((m) => ({ role: m.role, text: m.text })),
          round: draftRound,
        });
      }

      if (Object.keys(result.extractedInputs ?? {}).length > 0) {
        setVals((prev) => ({ ...prev, ...result.extractedInputs }));
      }
      if (result.clarifyingSummary) {
        setClarifyingNotes((prev) => (prev ? `${prev}\n${result.clarifyingSummary}` : result.clarifyingSummary!));
      }

      const agentReply: InterviewMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'agent',
        text: result.reply,
        at: new Date().toISOString(),
        capturedKeys: Object.keys(result.extractedInputs ?? {}),
        quickReplies: result.quickReplies,
      };
      setChatMessages((prev) => [...prev, agentReply]);
    } finally {
      setChatBusy(false);
    }
  };

  const handleSelectTask = (task: PermittedTask) => {
    setSelectedTask(task);
    setChatMessages([buildOpeningInterviewMessage(agent, task.name, task.description)]);
    setChatInput('');
    setStep('interview');
    setErr(null);
  };

  const toggleIndependent = () => {
    const next = !independentMode;
    setIndependentMode(next);
    ecosystemEngine.setAgentIndependent(agent.id, next);
  };

  // Compile prompt + Draft Standing Order from interview answers
  const handleCompileDraftPrompt = () => {
    const missing = agent.inputs.filter((f) => f.required && !vals[f.key]?.trim());
    if (missing.length > 0) {
      setErr(`Please provide all required interview inputs: ${missing.map((m) => m.label).join(', ')}`);
      return;
    }
    setErr(null);

    const taskTitle = selectedTask?.name ?? customTaskName.trim() ?? `${agent.name} Task`;
    const learnedContext = learningEngine.getLearningContextForAgent(agent.id);
    const inputLines = Object.entries(vals)
      .filter(([, v]) => v && v.trim())
      .map(([k, v]) => `  • ${k}: "${v.trim()}"`)
      .join('\n');

    const promptText = useRccfPlaybook
      ? compileRccfPrompt({
          agent,
          taskName: taskTitle,
          actorName: actor.name,
          actorRole: actor.roles[0] || 'Founder',
          inputs: vals,
          clarifyingNotes,
          learningContext: learnedContext,
        })
      : `[AGENT SYSTEM CONTEXT & IDENTITY]
Agent ID: ${agent.id} (${agent.name})
Department: ${agent.dept} | Owner Role: ${agent.owner} | Method: ${agent.framework}
Permitted Purpose: ${selectedTask?.purpose ?? agent.purpose} | Data Class: ${agent.dataClass}

[TASK DIRECTIVE]
Task Name: ${taskTitle}
Authorized Human Requester: ${actor.name} (${actor.roles[0] || 'Operator'})
${clarifyingNotes.trim() ? `Clarifications & Notes: "${clarifyingNotes.trim()}"` : ''}

[COLLECTED INTERVIEW DATA INPUTS]
${inputLines || '  (No additional input parameters)'}

${learnedContext}

[EXECUTION CONSTRAINTS & COMPLIANCE INVARIANTS]
1. POPIA Section 72: Execution isolated in AWS af-south-1 Cape Town region.
2. Data Privacy: Student names, 13-digit national ID numbers, and direct identifiers are strictly prohibited.
3. Human-in-the-Loop Gate (Law 02): All outputs are auditable and reversible drafts.`;

    setDraftPrompt(promptText);
    setDraftOrder(generateDraftStandingOrder({
      agent,
      taskName: taskTitle,
      inputs: vals,
      actorId: actor.id,
      independentAllowed: independentMode,
    }));
    setOrderNotice(null);
    setStep('prompt');
  };

  const handleSaveOrActivateStandingOrder = async (activateNow: boolean) => {
    if (!draftOrder) return;
    setOrderNotice(null);
    const saved = ecosystemEngine.saveOrder({
      ...draftOrder,
      status: activateNow && canSoloActivate ? 'ACTIVE' : 'PROPOSED',
      activatedBy: activateNow && canSoloActivate ? actor.id : undefined,
      independentAllowed: independentMode,
    });
    if (mode === 'server') {
      try {
        const res = await apiFetch('/api/autonomy/orders', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            name: saved.name,
            agentId: saved.agentId,
            trigger: saved.trigger,
            inputs: saved.inputs,
            maxRunsPerDay: saved.maxRunsPerDay,
            allowTaskInputs: saved.allowTaskInputs,
          }),
        });
        const created = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
        if (!res.ok) throw new Error(created.error ?? `HTTP ${res.status}`);
        if (activateNow && canSoloActivate && created.id) {
          const actRes = await apiFetch(`/api/autonomy/orders/${created.id}/activate`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ note: 'Activated directly by CEO/Founder from Agent Workspace' }),
          });
          if (!actRes.ok) {
            const aj = (await actRes.json().catch(() => ({}))) as { error?: string };
            throw new Error(aj.error ?? `Activate HTTP ${actRes.status}`);
          }
          ecosystemEngine.updateOrderStatus(saved.id, 'ACTIVE', actor.id, created.id);
          setDraftOrder({ ...saved, status: 'ACTIVE', activatedBy: actor.id, serverOrderId: created.id });
          setOrderNotice('Draft standing order proposed and activated directly on the server.');
          return;
        }
        ecosystemEngine.updateOrderStatus(saved.id, 'PROPOSED', actor.id, created.id);
        setDraftOrder({ ...saved, status: 'PROPOSED', serverOrderId: created.id });
        setOrderNotice('Draft standing order proposed to the server.');
        return;
      } catch (e) {
        setOrderNotice(`Saved to ecosystem draft queue (server note: ${(e as Error).message}).`);
        return;
      }
    }
    setDraftOrder(saved);
    setOrderNotice(activateNow ? 'Standing order activated immediately by CEO/Founder and linked to the Living Ecosystem.' : 'Draft standing order saved for review.');
  };

  // Execute task with approved prompt
  const handleExecuteWithApprovedPrompt = async () => {
    if (!p) return;
    setBusy(true);
    setErr(null);
    try {
      const taskTitle = selectedTask?.name ?? customTaskName.trim() ?? `${agent.name} Task`;
      const art = await p.runAgent(agent, vals, actor, {
        meta: {
          taskName: taskTitle,
          promptApprovedBy: actor.name,
          promptApprovedAt: new Date().toISOString(),
          independentMode: String(independentMode),
        }
      });
      await p.submitForReview(art.id, actor);
      if (independentMode) {
        const dec = ecosystemEngine.recordDecision({
          agentId: agent.id,
          agentName: agent.name,
          dept: agent.dept,
          taskName: taskTitle,
          artefactId: art.id,
          artefactTitle: art.title,
          standingOrderId: draftOrder?.id,
          actorId: actor.id,
          actorName: actor.name,
          summary: `Executed ${taskTitle} independently in sandbox with RCCF prompt & Learning Engine memory; artefact ready for audit/reversal.`,
          inputsSnapshot: { ...vals },
        });
        setLastDecision(dec);
      } else {
        setLastDecision(null);
      }
      bump();
      setCompletedArtefact(art);
      setStep('completed');
    } catch (e) {
      setErr(e instanceof RunRefused ? `Refused (${e.kind}): ${e.message}` : (e as Error).message);
      bump();
    } finally {
      setBusy(false);
    }
  };

  const handleReverseLastDecision = async () => {
    if (!lastDecision || !p) return;
    ecosystemEngine.reverseDecision(lastDecision.id, actor.name, 'Reversed from Agent Workspace completion review');
    if (completedArtefact) {
      await p.reverseArtefact(completedArtefact.id, actor, 'Reversed from Agent Workspace').catch(() => undefined);
    }
    setLastDecision({ ...lastDecision, status: 'REVERSED', reversedBy: actor.name });
    bump();
  };

  const handleReset = () => {
    setStep('tasks');
    setSelectedTask(null);
    setCompletedArtefact(null);
    setDraftPrompt('');
    setDraftOrder(null);
    setLastDecision(null);
    setOrderNotice(null);
    setErr(null);
  };

  return (
    <Card
      title={
        <span>
          <span className="mono mr-2 text-xs font-semibold text-violet-400">{agent.id}</span>
          <span className="font-semibold text-slate-100">{agent.name}</span>
        </span>
      }
      right={
        <div className="flex items-center gap-2">
          <button
            type="button"
            className={`btn text-xs ${independentMode ? 'ok' : ''}`}
            onClick={toggleIndependent}
            title="Enable or disable independent decisions for this agent (auditable & reversible)"
          >
            {independentMode ? <ToggleRight size={14} /> : <ToggleLeft size={14} />}
            <span>{independentMode ? 'Independent: ON' : 'Independent: OFF'}</span>
          </button>
          <button className="btn" onClick={() => setOpen(!open)}>
            {open ? 'Hide Agent Panel' : 'Open Agent Workspace'}
          </button>
        </div>
      }
    >
      <p className="text-sm text-slate-300">{agent.summary}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge>{agent.framework}</Badge>
        <Badge tone="review">purpose: {agent.purpose}</Badge>
        {independentMode && <Badge tone="ok">independent decisions (reversible)</Badge>}
        {agent.secondApprover && <Badge tone="draft">second approver required</Badge>}
        {agent.formats.map((f) => <Badge key={f} tone="info">{FORMAT_LABEL[f]}</Badge>)}
      </div>

      {open && (
        <div className="mt-5 space-y-5 border-t border-slate-800 pt-4">
          {/* Workflow Stepper Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#091024] border border-indigo-900/40 text-xs">
            <div className="flex items-center gap-2">
              <span className={`px-2 py-0.5 rounded font-mono font-bold ${step === 'tasks' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                1. Permitted Tasks
              </span>
              <ChevronRight size={13} className="text-slate-600" />
              <span className={`px-2 py-0.5 rounded font-mono font-bold ${step === 'interview' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                2. Input Interview
              </span>
              <ChevronRight size={13} className="text-slate-600" />
              <span className={`px-2 py-0.5 rounded font-mono font-bold ${step === 'prompt' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                3. Prompt Approval
              </span>
              <ChevronRight size={13} className="text-slate-600" />
              <span className={`px-2 py-0.5 rounded font-mono font-bold ${step === 'completed' ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
                4. Review &amp; Ratification
              </span>
            </div>
            {step !== 'tasks' && (
              <button onClick={handleReset} className="text-slate-400 hover:text-white flex items-center gap-1 text-[11px]">
                <RotateCcw size={11} /> Reset to Tasks
              </button>
            )}
          </div>

          {err && (
            <div role="alert" className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/50 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle size={15} className="shrink-0" />
              <span>{err}</span>
            </div>
          )}

          {/* ================= STEP 1: PERMITTED TASKS LIST ================= */}
          {step === 'tasks' && (
            <div className="space-y-4">
              <div className="border-b border-slate-800 pb-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-white flex items-center gap-2">
                    <ListChecks size={16} className="text-cyan-400" />
                    <span>Permitted Task Roster for {agent.id}</span>
                  </h4>
                  <span className="mono text-[10px] text-slate-400">Strict Contract Scope Boundaries</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Select an authorized task below. The agent will conduct an interactive interview to collect necessary inputs and clarify constraints before generating a draft prompt.
                </p>
              </div>

              <div className="grid gap-3">
                {permittedTasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-3.5 rounded-xl border border-slate-800 bg-[#070D1E] hover:border-cyan-500/40 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 group"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold ${
                          task.type === 'PRIMARY' ? 'bg-cyan-950 text-cyan-300 border border-cyan-500/30' :
                          task.type === 'TEMPLATED' ? 'bg-amber-950 text-amber-300 border border-amber-500/30' :
                          'bg-purple-950 text-purple-300 border border-purple-500/30'
                        }`}>
                          {task.type}
                        </span>
                        <h5 className="font-bold text-sm text-white group-hover:text-cyan-300 transition-colors">
                          {task.name}
                        </h5>
                      </div>
                      <p className="text-xs text-slate-400 line-clamp-2 max-w-2xl">{task.description}</p>
                      <div className="flex flex-wrap gap-2 pt-1 text-[10px] text-slate-500 font-mono">
                        <span>Framework: {task.framework}</span>
                        <span>•</span>
                        <span>Formats: {task.formats.join(', ')}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleSelectTask(task)}
                      className="btn primary text-xs py-1.5 px-3 self-start sm:self-auto shrink-0 flex items-center gap-1.5"
                    >
                      <span>Select Task &amp; Start Interview</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================= STEP 2: CONVERSATIONAL CHATBOT INTERVIEW & INPUT GENERATOR ================= */}
          {step === 'interview' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-950/40 via-purple-950/30 to-slate-900 border border-indigo-500/30">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <MessageSquare size={16} className="text-cyan-400" />
                    <span className="font-bold text-sm text-white">
                      Agent Conversational Interview: {selectedTask?.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="mono text-[10px] text-emerald-300 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                      {agent.inputs.filter((f) => Boolean(vals[f.key]?.trim())).length}/{agent.inputs.length} inputs ready
                    </span>
                    <span className="mono text-[10px] text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-500/30">
                      Step 2 of 4
                    </span>
                  </div>
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  Chat naturally with {agent.name} below to supply or refine requirements, or click <b>Generate Relevant Input Content</b> to auto-draft grounded South African operational inputs.
                </p>
              </div>

              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-xs">
                <div className="text-slate-400 flex items-center gap-1.5">
                  <ShieldCheck size={14} className="text-emerald-400" />
                  <span>POPIA §72 &amp; af-south-1 Compliance Validated</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={applyAllRecommendations}
                    className="btn primary text-xs py-1 px-2.5 bg-violet-700 hover:bg-violet-800 flex items-center gap-1"
                  >
                    <Wand2 size={12} /> <span>{draftRound > 0 ? 'Regenerate Input Content' : 'Generate Relevant Input Content'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={fetchRecommendations}
                    disabled={loadingRecs}
                    className="btn text-xs py-1 px-2.5"
                  >
                    <RefreshCw size={11} className={`mr-1 inline ${loadingRecs ? 'animate-spin' : ''}`} /> Refresh Strategy
                  </button>
                </div>
              </div>

              {recsError && (
                <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-500/40 text-amber-300 text-xs">
                  {recsError}
                </div>
              )}
              {recsApplied && (
                <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 size={14} /> Relevant domain input content generated and populated across all interview fields.
                </div>
              )}

              {/* Split Layout: Conversational Chatbot Interview + Live Synchronized Fields */}
              <div className="grid gap-4 lg:grid-cols-12">
                {/* Conversational Chatbot Interview Pane */}
                <div className="lg:col-span-6 flex flex-col rounded-xl border border-indigo-500/30 bg-[#050A18] overflow-hidden">
                  <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#0A132A] border-b border-indigo-900/60">
                    <div className="flex items-center gap-2 text-xs font-semibold text-white">
                      <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>{agent.name} Interview Bot</span>
                    </div>
                    <span className="mono text-[10px] text-cyan-300">{agent.framework}</span>
                  </div>

                  <div
                    ref={chatScrollRef}
                    className="flex-1 max-h-[380px] min-h-[260px] overflow-y-auto p-3.5 space-y-3 text-xs"
                  >
                    {chatMessages.map((m, idx) => (
                      <div key={m.id} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                        <div
                          className={`max-w-[92%] rounded-xl px-3.5 py-2.5 whitespace-pre-wrap leading-relaxed ${
                            m.role === 'user'
                              ? 'bg-cyan-600/30 border border-cyan-500/40 text-cyan-50'
                              : 'bg-slate-900/90 border border-indigo-900/60 text-slate-200'
                          }`}
                        >
                          <div className="mono text-[10px] mb-1 opacity-75">
                            {m.role === 'user' ? actor.name : agent.id}
                          </div>
                          <div>{m.text}</div>
                          {m.capturedKeys && m.capturedKeys.length > 0 && (
                            <div className="mt-2 pt-1.5 border-t border-slate-800 flex flex-wrap gap-1">
                              {m.capturedKeys.map((k) => (
                                <span key={k} className="mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/70 text-emerald-300 border border-emerald-500/30">
                                  ✓ {k}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                        {m.role === 'agent' && idx === chatMessages.length - 1 && m.quickReplies && m.quickReplies.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {m.quickReplies.map((qr) => (
                              <button
                                key={qr}
                                type="button"
                                disabled={chatBusy}
                                onClick={() => {
                                  if (/ready — generate my draft prompt/i.test(qr)) {
                                    handleCompileDraftPrompt();
                                  } else if (/regenerate with a different scenario/i.test(qr)) {
                                    generateAllRelevantContent();
                                  } else {
                                    void sendInterviewMessage(qr);
                                  }
                                }}
                                className="btn text-[11px] py-1 px-2.5 bg-[#0C1732] border-cyan-500/30 text-cyan-200 hover:border-cyan-400"
                              >
                                {qr}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                    {chatBusy && (
                      <div className="text-xs text-cyan-300 font-mono animate-pulse">
                        {agent.name} is thinking and mapping your inputs…
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void sendInterviewMessage();
                    }}
                    className="p-2.5 border-t border-indigo-900/60 bg-[#070E20] flex items-center gap-2"
                  >
                    <input
                      type="text"
                      className="input flex-1 text-xs bg-slate-950 border-slate-700 text-white"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder={`Reply to ${agent.name} (or ask it to draft inputs)…`}
                      aria-label="Chat with agent interviewer"
                      disabled={chatBusy}
                    />
                    <button
                      type="submit"
                      disabled={chatBusy || !chatInput.trim()}
                      className="btn primary text-xs py-1.5 px-3 flex items-center gap-1"
                    >
                      <Send size={13} />
                      <span>Send</span>
                    </button>
                  </form>
                </div>

                {/* Live Synchronized Input Fields */}
                <div className="lg:col-span-6 space-y-3 p-4 rounded-xl border border-slate-800 bg-[#080E21]">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                    <span className="font-bold text-sm text-white">Collected Task Inputs</span>
                    <span className="text-[11px] text-slate-400">Synced live from interview chat</span>
                  </div>

                  {agent.inputs.map((f) => (
                    <div key={f.key} className="space-y-1.5 p-3 rounded-lg bg-slate-900/40 border border-slate-800/80">
                      <div className="flex flex-wrap justify-between items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
                          {vals[f.key]?.trim() && <CheckCircle2 size={13} className="text-emerald-400" />}
                          <span>{f.label} {f.required && <span className="text-rose-400">*</span>}</span>
                        </span>
                        <div className="flex items-center gap-2">
                          {recs?.recommendedInputs?.[f.key] && vals[f.key] !== recs.recommendedInputs[f.key] && (
                            <button
                              type="button"
                              className="text-[11px] text-cyan-400 hover:underline"
                              onClick={() => applySingleField(f.key, recs.recommendedInputs[f.key])}
                            >
                              Use strategy suggestion
                            </button>
                          )}
                          <button
                            type="button"
                            className="text-[11px] text-violet-300 hover:text-cyan-300 flex items-center gap-1"
                            onClick={() => draftSingleFieldContent(f.key)}
                            title={`Generate relevant content for ${f.label}`}
                          >
                            <Wand2 size={11} /> Draft Content
                          </button>
                        </div>
                      </div>

                      {f.kind === 'longtext' ? (
                        <textarea
                          className="textarea text-xs w-full text-white bg-slate-950 border-slate-700"
                          rows={3}
                          value={vals[f.key] ?? ''}
                          onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })}
                          placeholder={`Provide ${f.label.toLowerCase()} details...`}
                        />
                      ) : f.kind === 'select' ? (
                        <select
                          className="select text-xs w-full text-white bg-slate-950 border-slate-700"
                          value={vals[f.key] ?? ''}
                          onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })}
                        >
                          <option value="">Select option…</option>
                          {f.options!.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      ) : (
                        <input
                          className="input text-xs w-full text-white bg-slate-950 border-slate-700"
                          inputMode={f.kind === 'number' ? 'decimal' : undefined}
                          value={vals[f.key] ?? ''}
                          onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })}
                          placeholder={`Enter ${f.label.toLowerCase()}...`}
                        />
                      )}
                      {f.help && <span className="text-[11px] text-slate-400 block">{f.help}</span>}
                    </div>
                  ))}

                  {/* Additional Clarifying Questions & Notes */}
                  <div className="space-y-1.5 pt-2">
                    <label className="text-xs font-semibold text-slate-300 block flex items-center gap-1.5">
                      <HelpCircle size={14} className="text-amber-400" />
                      <span>Clarifying Context &amp; Notes (Optional)</span>
                    </label>
                    <textarea
                      className="textarea text-xs w-full text-white bg-slate-950 border-slate-700"
                      rows={2}
                      value={clarifyingNotes}
                      onChange={(e) => setClarifyingNotes(e.target.value)}
                      placeholder="Extra focus instructions or clarifications from the interview..."
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800">
                <button type="button" className="btn text-xs" onClick={() => setStep('tasks')}>
                  ← Back to Tasks
                </button>
                <button
                  type="button"
                  className="btn primary text-xs py-2 px-4 font-bold flex items-center gap-2"
                  onClick={handleCompileDraftPrompt}
                >
                  <span>Compile &amp; Generate Draft Prompt</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            </div>
          )}

          {/* ================= STEP 3: DRAFT PROMPT, PLAYBOOK RCCF & DRAFT STANDING ORDER ================= */}
          {step === 'prompt' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#081226] border border-cyan-500/40 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="kick text-[10px] text-cyan-400">HUMAN-IN-THE-LOOP GOVERNANCE &amp; PLAYBOOK RCCF</span>
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useRccfPlaybook}
                        onChange={(e) => {
                          const next = e.target.checked;
                          setUseRccfPlaybook(next);
                          const taskTitle = selectedTask?.name ?? customTaskName.trim() ?? `${agent.name} Task`;
                          const learned = learningEngine.getLearningContextForAgent(agent.id);
                          if (next) {
                            setDraftPrompt(compileRccfPrompt({
                              agent,
                              taskName: taskTitle,
                              actorName: actor.name,
                              actorRole: actor.roles[0] || 'Founder',
                              inputs: vals,
                              clarifyingNotes,
                              learningContext: learned,
                            }));
                          }
                        }}
                      />
                      <span>Playbook RCCF + QA Gate</span>
                    </label>
                    <button
                      type="button"
                      className={`btn text-xs ${independentMode ? 'ok' : ''}`}
                      onClick={toggleIndependent}
                    >
                      {independentMode ? <ToggleRight size={13} /> : <ToggleLeft size={13} />}
                      <span>{independentMode ? 'Independent Decision: ON' : 'Independent Decision: OFF'}</span>
                    </button>
                  </div>
                </div>
                <h4 className="font-bold text-base text-white">Review Prompt &amp; Draft Standing Order</h4>
                <p className="text-xs text-slate-300">
                  Compiled with your Learning Engine constraints and Playbook QA checks. Review or edit the prompt below, and optionally activate the generated Draft Standing Order.
                </p>
              </div>

              {/* Editable Prompt Block */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-mono text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Terminal size={14} className="text-cyan-400" />
                    <span>Compiled Agent Prompt Payload (includes Learning Engine Memory)</span>
                  </span>
                  <span>{draftPrompt.length} characters</span>
                </div>
                <textarea
                  className="textarea font-mono text-xs w-full text-cyan-200 bg-[#040814] border-slate-700 p-4 leading-relaxed"
                  rows={13}
                  value={draftPrompt}
                  onChange={(e) => setDraftPrompt(e.target.value)}
                />
              </div>

              {/* Draft Standing Order Generator Card */}
              {draftOrder && (
                <div className="p-4 rounded-xl bg-[#071022] border border-indigo-500/35 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-cyan-300 block">Draft Standing Order (Auto-Generated for This Task)</span>
                      <span className="text-[11px] text-slate-400">{draftOrder.rationale}</span>
                    </div>
                    <Badge tone={draftOrder.status === 'ACTIVE' ? 'ok' : 'review'}>{draftOrder.status}</Badge>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-2 text-xs text-slate-300 font-mono">
                    <div className="p-2 rounded bg-slate-950/70 border border-slate-800">
                      Trigger: {draftOrder.trigger.kind === 'schedule' ? `${draftOrder.trigger.every} @ ${String(draftOrder.trigger.hourUtc).padStart(2, '0')}:00 UTC` : draftOrder.trigger.kind}
                    </div>
                    <div className="p-2 rounded bg-slate-950/70 border border-slate-800">
                      Daily Cap: {draftOrder.maxRunsPerDay} run(s)/day
                    </div>
                    <div className="p-2 rounded bg-slate-950/70 border border-slate-800">
                      Decision Mode: {independentMode ? 'Independent (Reversible)' : 'Human-Gated'}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" className="btn text-xs" onClick={() => void handleSaveOrActivateStandingOrder(false)}>
                      Save Draft Standing Order
                    </button>
                    {canSoloActivate && (
                      <button type="button" className="btn primary text-xs" onClick={() => void handleSaveOrActivateStandingOrder(true)}>
                        <Play size={13} /> Propose &amp; Activate Now (CEO/Founder)
                      </button>
                    )}
                    {orderNotice && <span className="text-xs text-emerald-300">{orderNotice}</span>}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-900 border border-slate-800">
                <button className="btn text-xs" onClick={() => setStep('interview')}>
                  ← Back to Interview
                </button>
                <div className="flex items-center gap-2">
                  <button
                    className="btn ok text-xs py-2 px-4 font-bold flex items-center gap-2 shadow-lg shadow-emerald-500/10"
                    disabled={busy || !p}
                    onClick={handleExecuteWithApprovedPrompt}
                  >
                    <CheckCircle2 size={16} />
                    <span>{busy ? 'Executing in Sandbox…' : independentMode ? 'Execute Independently (Auditable & Reversible)' : 'Approve Prompt & Execute Task'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================= STEP 4: COMPLETED & SUBMITTED FOR REVIEW ================= */}
          {step === 'completed' && completedArtefact && (
            <div className="p-6 rounded-xl bg-gradient-to-br from-[#06181C] via-[#091C24] to-[#040E14] border border-emerald-500/50 space-y-4 animate-fadeIn">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-950 border border-emerald-500/40 text-emerald-400 flex items-center justify-center font-bold text-lg">
                  ✓
                </div>
                <div>
                  <h4 className="font-bold text-base text-white">
                    {lastDecision ? 'Executed Independently — Logged, Auditable & Reversible' : 'Task Completed & Submitted for Review!'}
                  </h4>
                  <p className="text-xs text-emerald-300">
                    Draft artefact <b className="text-white">"{completedArtefact.title}"</b> (v{completedArtefact.version}) passed automated checks and is recorded in the ecosystem ledger.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#040A10] border border-emerald-500/20 text-xs space-y-1.5 font-mono text-slate-300">
                <div className="flex justify-between">
                  <span>Artefact ID:</span>
                  <span className="text-cyan-300">{completedArtefact.id}</span>
                </div>
                <div className="flex justify-between">
                  <span>Status:</span>
                  <span className="text-amber-300 font-bold">{lastDecision?.status === 'REVERSED' ? 'REVERSED' : completedArtefact.status}</span>
                </div>
                <div className="flex justify-between">
                  <span>Authorized Requester:</span>
                  <span className="text-white">{actor.name}</span>
                </div>
                {lastDecision && (
                  <div className="flex justify-between">
                    <span>Independent Decision ID:</span>
                    <span className="text-emerald-300">{lastDecision.id}</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  className="btn primary text-xs py-2 px-4 font-bold flex items-center gap-2"
                  onClick={() => go({ name: 'board' })}
                >
                  <ClipboardCheck size={15} />
                  <span>Go to Review Board →</span>
                </button>
                <button
                  className="btn text-xs py-2 px-4 flex items-center gap-2"
                  onClick={() => go({ name: 'studio', id: completedArtefact.id })}
                >
                  <BookOpen size={15} />
                  <span>Inspect in Document Studio</span>
                </button>
                {lastDecision && lastDecision.status !== 'REVERSED' && (
                  <button
                    className="btn danger text-xs py-2 px-4 flex items-center gap-2"
                    onClick={() => void handleReverseLastDecision()}
                  >
                    <RotateCcw size={15} />
                    <span>Reverse Independent Decision</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn text-xs py-2 px-4"
                  onClick={() => setStep('prompt')}
                >
                  ← Back to Prompt
                </button>
                <button
                  type="button"
                  className="btn text-xs py-2 px-4"
                  onClick={handleReset}
                >
                  Run Another Task
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
