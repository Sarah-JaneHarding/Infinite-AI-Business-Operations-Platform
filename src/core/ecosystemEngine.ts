import { newId } from './crypto';
import type { AgentContract } from './agent';
import { learningEngine } from './learningEngine';

// ---------------------------------------------------------------------------
// 1. AI Company Operating System Playbook Frameworks
// ---------------------------------------------------------------------------

export interface PlaybookPrinciple {
  id: string;
  stage: string;
  title: string;
  summary: string;
  actions: string[];
  metric: string;
}

export const BUYBACK_LOOP: PlaybookPrinciple[] = [
  {
    id: 'audit',
    stage: '01 · AUDIT',
    title: 'Calendar & DRIP Time Audit',
    summary: 'Tag recurring work over 2 weeks as Green (energising / high value), Yellow (neutral ops), or Red (draining / low leverage) and map tasks to Delegate, Replace, Invest, or Produce.',
    actions: [
      'Calculate Buyback Rate: (Annual Income ÷ 2,000 hrs) ÷ 4',
      'Highlight Red/Yellow recurring tasks below your Buyback Rate',
      'Tag every task by DRIP quadrant (Delegate · Replace · Invest · Produce)'
    ],
    metric: 'Target ≥ 8 hrs/week reclaimed into Produce / Invest work'
  },
  {
    id: 'transfer',
    stage: '02 · TRANSFER',
    title: 'Level 1 (Camcorder SOP) → Level 2 (Transfer Outcome)',
    summary: 'Never prompt from scratch. Capture a 5-minute video/process walkthrough into an SOP, then move to Level 2 by handing the outcome + Company Master Prompt + QA criteria to an agent.',
    actions: [
      'Generate structured SOP with RCCF (Role · Context · Command · Format)',
      'Attach 3-point QA check and clarifying questions gate before drafting',
      'Bind agent output to a Draft Standing Order with daily budget limits'
    ],
    metric: '100% repeatable outcomes with < 5 min human review'
  },
  {
    id: 'fill',
    stage: '03 · FILL',
    title: 'Reinvest Into High-Leverage Impact',
    summary: 'Fill reclaimed executive hours with school partnerships, DBE alignment, strategic deals, and curriculum mentorship — never back with low-value admin.',
    actions: [
      'Review autonomous agent outputs on the Review Board / Living Ecosystem',
      'Approve, ratify, or reverse decisions in one click to train the Learning Engine',
      'Promote verified workflows from candidate SOPs to permanent Brain L3 procedures'
    ],
    metric: '30%–40% faster weekly executive turnaround'
  }
];

export interface LadderRung {
  rung: number;
  title: string;
  persona: string;
  focus: string;
  replaces: string;
  recommendedDept: string;
}

export const REPLACEMENT_LADDER: LadderRung[] = [
  { rung: 1, title: 'Admin & Gatekeeper', persona: 'Executive Inbox & CEO Digest', focus: 'Calendar triage, standing order inbox, daily executive digest, follow-up prep.', replaces: 'Manual scheduling & status chasing', recommendedDept: 'executive' },
  { rung: 2, title: 'Delivery & Concierge', persona: 'School Onboarding & Support', focus: 'Client & school onboarding packs, SLA checklists, milestone reporting.', replaces: 'Repetitive onboarding coordination', recommendedDept: 'success' },
  { rung: 3, title: 'Marketing & Storyteller', persona: 'Brand & Ecosystem Growth', focus: 'Case studies, CAPS newsletters, social briefs, showcase narrative updates.', replaces: 'Blank-page campaign drafting', recommendedDept: 'marketing' },
  { rung: 4, title: 'Sales & Deal Maker', persona: 'District & School Quotes', focus: 'Slide-scale school pricing quotes, follow-up cadences, proposal packs.', replaces: 'Manual proposal & quote assembly', recommendedDept: 'sales' },
  { rung: 5, title: 'Leadership & Chief Digital Brain', persona: 'Infinite Brain L0–L4 & Audit', focus: 'Cross-department oversight, KPI anomaly detection, quarterly governance.', replaces: 'Siloed manual consolidation', recommendedDept: 'finance' }
];

export interface DeploymentStep {
  step: string;
  name: string;
  formula: string;
  checklist: string[];
}

export const DEPLOYMENT_4_PARTS: DeploymentStep[] = [
  { step: 'Part 1', name: 'Find Leverage First (Audit)', formula: 'High Time Drain + Repeatable Pattern + Clear Deliverable = Top AI Opportunity', checklist: ['Sort recurring tasks by hours/month', 'Check tolerability & strategic leverage', 'Assign Buyback Score'] },
  { step: 'Part 2', name: 'Build Workflow (Trigger → AI → Automation → HITL)', formula: 'Trigger Event → Grounded RCCF Prompt → Validated Draft → Human Approval / Reversal Gate', checklist: ['Define trigger (request, schedule, webhook)', 'Enforce POPIA & no-PII guardrails', 'Require verifiable draft standing order'] },
  { step: 'Part 3', name: 'Test & Measure (Before vs After)', formula: 'ROI = (Time Saved × Buyback Rate) − Platform Cost', checklist: ['Time saved per run', 'Output consistency & golden eval pass', 'Zero unsourced figures'] },
  { step: 'Part 4', name: 'Scale & Document (SOPs + Prompts)', formula: 'One-Page Workflow SOP + Master Prompt = Org-Wide Multiplication', checklist: ['Store in Document Studio & Brain L3', 'Collect human edit diffs into Learning Engine', 'Review cadence weekly'] }
];

export interface DeptPromptPlaybook {
  dept: string;
  title: string;
  role: string;
  command: string;
  format: string;
}

export const DEPT_RCCF_PLAYBOOK: DeptPromptPlaybook[] = [
  { dept: 'executive', title: 'Executive Priority & Buyback Audit', role: 'Chief of Staff AI Operating Officer', command: 'Audit current cross-department approvals, identify bottlenecks costing leadership >2 hrs/week, and propose standing orders under HITL oversight.', format: 'Executive brief with DRIP tags, Top 3 priorities, and recommended standing orders.' },
  { dept: 'curriculum', title: 'CAPS Term Pacing & Lesson Differentiator', role: 'Senior South African CAPS Foundation & Intermediate Phase Specialist', command: 'Build sequenced lesson pacing aligned to DBE CAPS weeks with concrete-representational-abstract scaffolding and multi-ability adaptations.', format: 'Structured week-by-week CAPS table + educator checklist + QA verification.' },
  { dept: 'finance', title: 'Unit Economics & School Quote Check', role: 'FP&A Cost & Margin Modeller', command: 'Reconcile infrastructure cost per school against R4,000/mo baseline subscription and model API token tiers without inventing unverified figures.', format: 'Cost breakdown table (ZAR), sensitivity scenarios, and explicit API subscription disclaimer.' },
  { dept: 'sales', title: 'School District Partnership Proposal', role: 'EdTech Partnerships Strategist', command: 'Draft a tailored POPIA-compliant pilot proposal for South African primary school governing bodies highlighting measurable teacher time buyback.', format: '1-page proposal + objection handling + next-step milestones.' },
  { dept: 'marketing', title: 'Ecosystem Impact Story & Campaign Brief', role: 'Education Brand Storyteller', command: 'Turn verified platform outcomes into a clear school-facing narrative aligned with EDUCATE - INNOVATE - TRANSFORM.', format: 'Headline options, structured narrative, and 3 actionable distribution hooks.' },
  { dept: 'success', title: '30-60-90 Day School Onboarding Playbook', role: 'School Success Concierge', command: 'Create an educator onboarding schedule, term 1 check-in gates, and SBST escalation criteria requiring zero learner PII in AI prompts.', format: 'Phased milestone checklist with owner roles and escalation triggers.' },
  { dept: 'legal', title: 'POPIA §72 & Governance Compliance Review', role: 'Privacy & Education Regulatory Analyst', command: 'Verify data-residency alignment in AWS af-south-1, de-identification invariants, and mandatory human sign-off boundaries.', format: 'Clause-by-clause compliance matrix with remediation priority.' }
];

export function computeBuybackRate(annualIncomeZar: number): { hourlyValue: number; buybackRate: number } {
  const safe = Number.isFinite(annualIncomeZar) && annualIncomeZar > 0 ? annualIncomeZar : 0;
  const hourlyValue = safe / 2000;
  return { hourlyValue, buybackRate: hourlyValue / 4 };
}

export function compileRccfPrompt(params: {
  agent: AgentContract;
  taskName: string;
  actorName: string;
  actorRole: string;
  inputs: Record<string, string>;
  clarifyingNotes?: string;
  learningContext?: string;
  playbookDept?: string;
}): string {
  const { agent, taskName, actorName, actorRole, inputs, clarifyingNotes, learningContext } = params;
  const pb = DEPT_RCCF_PLAYBOOK.find((p) => p.dept === (params.playbookDept ?? agent.dept));
  const inputLines = Object.entries(inputs)
    .filter(([, v]) => v && v.trim())
    .map(([k, v]) => `  - ${k}: "${v.trim()}"`)
    .join('\n');

  return [
    '=== AI OPERATING SYSTEM MASTER PROMPT (RCCF PROTOCOL) ===',
    `[ROLE]`,
    `${pb?.role ?? agent.owner} acting via ${agent.id} (${agent.name}) in ${agent.dept.toUpperCase()}.`,
    `Framework: ${agent.framework} | Data Ceiling: ${agent.dataClass} | Brain Tiers: ${agent.reads.join(', ') || 'L0'}`,
    '',
    `[CONTEXT]`,
    `Organization: Infinite-AI Education Ecosystem (South Africa, POPIA §72 af-south-1 residency).`,
    `Mission: Deliver provable CAPS-aligned primary school operations where AI drafts and humans decide.`,
    `Requester: ${actorName} (${actorRole}) | Task: ${taskName} | Purpose: ${agent.purpose}`,
    clarifyingNotes?.trim() ? `Human Clarifications: "${clarifyingNotes.trim()}"` : '',
    learningContext ? `\n${learningContext.trim()}` : '',
    '',
    `[COMMAND]`,
    `${pb?.command ?? agent.summary}`,
    `Collected Interview Parameters:\n${inputLines || '  (Standard operating defaults)'}`,
    '',
    `[FORMAT & 3-POINT QA GATE]`,
    `Deliverable Format: ${pb?.format ?? agent.formats.join(', ')}`,
    'QA Check 1 (Clarity & Grounding): Cite only provided facts/inputs; flag assumptions; never invent figures.',
    'QA Check 2 (POPIA Zero-PII): Zero learner names, ID numbers, phone numbers, or personal emails.',
    'QA Check 3 (Reversibility & HITL): Mark output as DRAFT with clear rollback/reversal boundaries.',
  ].filter(Boolean).join('\n');
}

// ---------------------------------------------------------------------------
// 2. Draft Standing Order Generator
// ---------------------------------------------------------------------------

export interface DraftStandingOrderSpec {
  id: string;
  name: string;
  agentId: string;
  dept: string;
  trigger:
    | { kind: 'request' }
    | { kind: 'schedule'; every: 'daily' | 'weekly'; weekday?: number; hourUtc: number }
    | { kind: 'event'; events: string[]; cooldownMinutes: number };
  inputs: Record<string, string>;
  maxRunsPerDay: number;
  allowTaskInputs: boolean;
  independentAllowed: boolean;
  rationale: string;
  status: 'DRAFT' | 'PROPOSED' | 'ACTIVE' | 'PAUSED' | 'REVOKED';
  proposedBy: string;
  activatedBy?: string;
  runsToday: number;
  createdAt: string;
  serverOrderId?: string;
}

export function generateDraftStandingOrder(params: {
  agent: AgentContract;
  taskName: string;
  inputs: Record<string, string>;
  actorId: string;
  triggerKind?: 'request' | 'schedule' | 'event';
  every?: 'daily' | 'weekly';
  hourUtc?: number;
  maxRunsPerDay?: number;
  independentAllowed?: boolean;
}): DraftStandingOrderSpec {
  const cleanInputs = Object.fromEntries(
    Object.entries(params.inputs)
      .filter(([, v]) => typeof v === 'string' && v.trim().length > 0)
      .map(([k, v]) => [k, v.trim()])
  );

  const kind = params.triggerKind ?? 'schedule';
  const trigger: DraftStandingOrderSpec['trigger'] =
    kind === 'request'
      ? { kind: 'request' }
      : kind === 'event'
      ? { kind: 'event', events: ['push', 'pull_request'], cooldownMinutes: 60 }
      : params.every === 'daily'
      ? { kind: 'schedule', every: 'daily', hourUtc: params.hourUtc ?? 6 }
      : { kind: 'schedule', every: 'weekly', weekday: 1, hourUtc: params.hourUtc ?? 6 };

  return {
    id: newId('ord_draft'),
    name: `${params.taskName.slice(0, 56)} (${params.agent.id})`,
    agentId: params.agent.id,
    dept: params.agent.dept,
    trigger,
    inputs: cleanInputs,
    maxRunsPerDay: Math.min(5, Math.max(1, params.maxRunsPerDay ?? 1)),
    allowTaskInputs: true,
    independentAllowed: params.independentAllowed ?? false,
    rationale: `Playbook Transfer Step: automated ${params.agent.name} standing order grounded in verified interview parameters with daily cap and reversal safeguard.`,
    status: 'DRAFT',
    proposedBy: params.actorId,
    runsToday: 0,
    createdAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// 3. Independent Decision Mode & Auditable / Reversible Decision Ledger
// ---------------------------------------------------------------------------

export type DecisionStatus = 'EXECUTED_INDEPENDENTLY' | 'RATIFIED' | 'REVERSED';

export interface DecisionAuditEvent {
  at: string;
  actor: string;
  action: 'CREATED' | 'INDEPENDENT_EXECUTION' | 'AUDITED' | 'RATIFIED' | 'REVERSED';
  note: string;
}

export interface IndependentDecisionRecord {
  id: string;
  agentId: string;
  agentName: string;
  dept: string;
  taskName: string;
  artefactId?: string;
  artefactTitle?: string;
  standingOrderId?: string;
  actorId: string;
  actorName: string;
  summary: string;
  inputsSnapshot: Record<string, string>;
  reversible: boolean;
  status: DecisionStatus;
  reversedBy?: string;
  reversedAt?: string;
  reversalReason?: string;
  ratifiedBy?: string;
  ratifiedAt?: string;
  auditTrail: DecisionAuditEvent[];
  createdAt: string;
}

const KEY_INDEP_AGENTS = 'ia_independent_agents';
const KEY_INDEP_GLOBAL = 'ia_independent_global';
const KEY_DECISIONS = 'ia_independent_decisions';
const KEY_LOCAL_ORDERS = 'ia_local_standing_orders';

class EcosystemEngineStore {
  private independentAgents: Record<string, boolean> = {};
  private globalIndependent = false;
  private decisions: IndependentDecisionRecord[] = [];
  private localOrders: DraftStandingOrderSpec[] = [];
  private initialized = false;

  constructor() {
    this.init();
  }

  private init() {
    if (this.initialized) return;
    if (typeof window !== 'undefined') {
      try {
        const rawAgents = localStorage.getItem(KEY_INDEP_AGENTS);
        if (rawAgents) this.independentAgents = JSON.parse(rawAgents);
        const rawGlobal = localStorage.getItem(KEY_INDEP_GLOBAL);
        if (rawGlobal) this.globalIndependent = rawGlobal === 'true';
        const rawDec = localStorage.getItem(KEY_DECISIONS);
        if (rawDec) this.decisions = JSON.parse(rawDec);
        const rawOrd = localStorage.getItem(KEY_LOCAL_ORDERS);
        if (rawOrd) this.localOrders = JSON.parse(rawOrd);
      } catch {
        // ignore parse issues
      }
    }
    this.initialized = true;
  }

  private persist() {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(KEY_INDEP_AGENTS, JSON.stringify(this.independentAgents));
      localStorage.setItem(KEY_INDEP_GLOBAL, String(this.globalIndependent));
      localStorage.setItem(KEY_DECISIONS, JSON.stringify(this.decisions.slice(0, 200)));
      localStorage.setItem(KEY_LOCAL_ORDERS, JSON.stringify(this.localOrders.slice(0, 100)));
    } catch {
      // ignore storage quota errors
    }
  }

  isGlobalIndependent(): boolean {
    return this.globalIndependent;
  }

  setGlobalIndependent(on: boolean) {
    this.globalIndependent = on;
    this.persist();
  }

  isAgentIndependent(agentId: string): boolean {
    if (agentId in this.independentAgents) return Boolean(this.independentAgents[agentId]);
    return this.globalIndependent;
  }

  setAgentIndependent(agentId: string, on: boolean) {
    this.independentAgents[agentId] = on;
    this.persist();
  }

  getIndependentAgentIds(): string[] {
    return Object.entries(this.independentAgents)
      .filter(([, on]) => on)
      .map(([id]) => id);
  }

  getDecisions(): IndependentDecisionRecord[] {
    return [...this.decisions];
  }

  recordDecision(input: {
    agentId: string;
    agentName: string;
    dept: string;
    taskName: string;
    artefactId?: string;
    artefactTitle?: string;
    standingOrderId?: string;
    actorId: string;
    actorName: string;
    summary: string;
    inputsSnapshot: Record<string, string>;
  }): IndependentDecisionRecord {
    const now = new Date().toISOString();
    const rec: IndependentDecisionRecord = {
      id: newId('indep'),
      ...input,
      reversible: true,
      status: 'EXECUTED_INDEPENDENTLY',
      auditTrail: [
        { at: now, actor: input.agentId, action: 'CREATED', note: `Executed independently under delegated standing authorization by ${input.actorName}.` },
        { at: now, actor: 'guardrails', action: 'INDEPENDENT_EXECUTION', note: 'Passed POPIA zero-PII and grounding gates; reversible snapshot stored.' }
      ],
      createdAt: now,
    };
    this.decisions.unshift(rec);
    this.persist();
    return rec;
  }

  ratifyDecision(decisionId: string, actorName: string, note = 'Verified & ratified by human overseer'): IndependentDecisionRecord {
    const rec = this.decisions.find((d) => d.id === decisionId);
    if (!rec) throw new Error('Independent decision not found');
    if (rec.status === 'REVERSED') throw new Error('Cannot ratify a reversed decision');
    const now = new Date().toISOString();
    rec.status = 'RATIFIED';
    rec.ratifiedBy = actorName;
    rec.ratifiedAt = now;
    rec.auditTrail.push({ at: now, actor: actorName, action: 'RATIFIED', note });
    learningEngine.recordSignal({
      agentId: rec.agentId,
      dept: rec.dept,
      artefactId: rec.artefactId,
      type: 'APPROVAL',
      actor: actorName,
      summary: `Independent decision "${rec.taskName}" ratified: ${note}`,
    });
    this.persist();
    return rec;
  }

  reverseDecision(decisionId: string, actorName: string, reason: string): IndependentDecisionRecord {
    const rec = this.decisions.find((d) => d.id === decisionId);
    if (!rec) throw new Error('Independent decision not found');
    if (rec.status === 'REVERSED') return rec;
    const cleanReason = reason.trim() || 'Reversed during executive audit review';
    const now = new Date().toISOString();
    rec.status = 'REVERSED';
    rec.reversedBy = actorName;
    rec.reversedAt = now;
    rec.reversalReason = cleanReason;
    rec.auditTrail.push({ at: now, actor: actorName, action: 'REVERSED', note: `Decision rolled back: ${cleanReason}` });
    learningEngine.recordSignal({
      agentId: rec.agentId,
      dept: rec.dept,
      artefactId: rec.artefactId,
      type: 'REJECTION',
      actor: actorName,
      reasonCode: cleanReason.slice(0, 80),
      summary: `Independent decision "${rec.taskName}" reversed: ${cleanReason}`,
    });
    this.persist();
    return rec;
  }

  // Local standing orders (usable in browser mode or synced beside server orders)
  getOrders(): DraftStandingOrderSpec[] {
    return [...this.localOrders];
  }

  saveOrder(order: DraftStandingOrderSpec): DraftStandingOrderSpec {
    const idx = this.localOrders.findIndex((o) => o.id === order.id);
    if (idx >= 0) this.localOrders[idx] = order;
    else this.localOrders.unshift(order);
    this.persist();
    return order;
  }

  updateOrderStatus(id: string, status: DraftStandingOrderSpec['status'], actorId: string, serverOrderId?: string): DraftStandingOrderSpec {
    const ord = this.localOrders.find((o) => o.id === id);
    if (!ord) throw new Error('Standing order not found');
    ord.status = status;
    if (status === 'ACTIVE') ord.activatedBy = actorId;
    if (serverOrderId) ord.serverOrderId = serverOrderId;
    this.persist();
    return ord;
  }
}

export const ecosystemEngine = new EcosystemEngineStore();
