import { newId } from './crypto';
import type { InputField } from './agent';
import type { Purpose } from './types';
import { ALL_PURPOSES, checkDef, keyOf, newDefId, saveDef, type CSec, type CustomAgentDef, type DefStore } from '../departments/custom';
import { DEPARTMENTS, deptById } from '../departments';

export interface GenTeamBlueprint {
  id: string;
  roleTitle: string;
  pod: string;
  recommendedDept: string;
  purpose: Purpose;
  summary: string;
  rccfFocus: string;
  inputs: InputField[];
  sections: CSec[];
}

export const GENTEAM_BLUEPRINTS: GenTeamBlueprint[] = [
  {
    id: 'gt-chief-of-staff',
    roleTitle: 'GenTeam Chief of Staff & Buyback Pod',
    pod: 'Executive Command Pod',
    recommendedDept: 'executive',
    purpose: 'strategy_planning',
    summary: 'Orchestrates weekly leadership priorities using the AI Buyback Loop (Audit · Transfer · Fill) and generates board-ready memos.',
    rccfFocus: 'Triage leadership bottlenecks and convert recurring tasks into reversible Standing Orders.',
    inputs: [
      { key: 'period', label: 'Operating Period', kind: 'text', required: true },
      { key: 'priorities', label: 'Key Strategic Objectives', kind: 'longtext', required: true },
      { key: 'bottlenecks', label: 'Current Red/Yellow Time Drains', kind: 'longtext', required: false },
    ],
    sections: [
      { h: 'Executive Summary & Buyback Audit', kind: 'input', ref: 'priorities' },
      { h: 'Red/Yellow Task Replacement Plan', kind: 'input', ref: 'bottlenecks' },
      { h: 'Recommended Delegated Standing Orders', kind: 'checks', items: ['POPIA §72 verified', 'One-click reversal snapshot active', 'Daily run budget capped'] },
    ],
  },
  {
    id: 'gt-curriculum-architect',
    roleTitle: 'GenTeam CAPS Curriculum Architect',
    pod: 'Academic & Curriculum Pod',
    recommendedDept: 'curriculum',
    purpose: 'content_review',
    summary: 'Designs multi-week DBE CAPS aligned pacing guides, CRA scaffolding sequences, and home-language decodable support drafts.',
    rccfFocus: 'Deliver Grade R-7 CAPS term pacing anchored to official ATP outcomes.',
    inputs: [
      { key: 'grade_subject', label: 'Grade & Subject', kind: 'text', required: true },
      { key: 'term_focus', label: 'CAPS Term & Topic Focus', kind: 'longtext', required: true },
      { key: 'differentiation', label: 'Differentiation & Home Language Notes', kind: 'longtext', required: false },
    ],
    sections: [
      { h: 'CAPS Scope & Sequencing', kind: 'input', ref: 'grade_subject' },
      { h: 'Weekly Instructional Blueprint', kind: 'input', ref: 'term_focus' },
      { h: 'Differentiated Scaffolding', kind: 'input', ref: 'differentiation' },
      { h: 'Educator Ratification Checklist', kind: 'checks', items: ['Zero learner PII included', 'DBE CAPS clause cited', 'HOD review scheduled'] },
    ],
  },
  {
    id: 'gt-unit-econ-analyst',
    roleTitle: 'GenTeam School Unit Economics Analyst',
    pod: 'Finance & Pricing Pod',
    recommendedDept: 'finance',
    purpose: 'financial_planning',
    summary: 'Models cost per school, AWS af-south-1 infrastructure burn, API model subscription headroom, and break-even scenarios.',
    rccfFocus: 'Ground every figure in typed inputs or the R4,000/mo baseline model with explicit API disclaimers.',
    inputs: [
      { key: 'school_count', label: 'Target School Count', kind: 'number', required: true },
      { key: 'learner_avg', label: 'Average Learners per School', kind: 'number', required: true },
      { key: 'assumptions', label: 'Cost & Model Tier Assumptions', kind: 'longtext', required: true },
    ],
    sections: [
      { h: 'School Cohort Parameters', kind: 'input', ref: 'school_count' },
      { h: 'Unit Economics & Margin Notes', kind: 'input', ref: 'assumptions' },
      { h: 'Mandatory Pricing Disclaimer', kind: 'text', text: 'Estimated infrastructure and operating cost based on school size. Actual cost depends on active model subscription and API usage.' },
    ],
  },
  {
    id: 'gt-popia-compliance',
    roleTitle: 'GenTeam POPIA & Governance Auditor',
    pod: 'Legal & Privacy Pod',
    recommendedDept: 'legal',
    purpose: 'compliance_review',
    summary: 'Audits workflows, third-party workspace pods, and outbound data flows for POPIA Section 72 alignment and zero-PII enforcement.',
    rccfFocus: 'Enforce strict boundaries before external workspace outputs enter the Brain or Data Warehouse.',
    inputs: [
      { key: 'workflow_scope', label: 'Workflow / Integration Audited', kind: 'text', required: true },
      { key: 'findings', label: 'Observed Data Flows & Controls', kind: 'longtext', required: true },
    ],
    sections: [
      { h: 'Audit Scope', kind: 'input', ref: 'workflow_scope' },
      { h: 'Privacy & Governance Findings', kind: 'input', ref: 'findings' },
      { h: 'Mandatory Safeguards', kind: 'checks', items: ['af-south-1 residency confirmed', 'Learner identifiers blocked', 'Reversal audit trail active'] },
    ],
  },
  {
    id: 'gt-growth-partnerships',
    roleTitle: 'GenTeam School Growth & Partnerships Pod',
    pod: 'Sales & Marketing Pod',
    recommendedDept: 'sales',
    purpose: 'sales_pipeline',
    summary: 'Builds SGB pilot proposals, time-buyback value cases for principals, and district rollout briefs.',
    rccfFocus: 'Translate platform outcomes into clear executive proposals anchored in teacher time reclaimed.',
    inputs: [
      { key: 'district_profile', label: 'Province / School District Profile', kind: 'text', required: true },
      { key: 'proposal_focus', label: 'Pilot Scope & Objectives', kind: 'longtext', required: true },
    ],
    sections: [
      { h: 'Target School / District Profile', kind: 'input', ref: 'district_profile' },
      { h: 'Pilot Value Proposition', kind: 'input', ref: 'proposal_focus' },
      { h: 'Governance & Next Steps', kind: 'steps', items: ['Principal discovery walkthrough', 'Compliance & POPIA pack sign-off', '30-day pilot launch under Review Board'] },
    ],
  },
  {
    id: 'gt-sre-automation',
    roleTitle: 'GenTeam Reliability & Ecosystem Ops Pod',
    pod: 'Engineering & DevOps Pod',
    recommendedDept: 'devops',
    purpose: 'infrastructure_ops',
    summary: 'Reviews telemetry, agent sandbox pass rates, and workspace connector health across all 16 business departments.',
    rccfFocus: 'Identify brittle manual steps and convert them into resilient automated workflows.',
    inputs: [
      { key: 'system_area', label: 'Subsystem / Department Area', kind: 'text', required: true },
      { key: 'observations', label: 'Reliability & Latency Observations', kind: 'longtext', required: true },
    ],
    sections: [
      { h: 'Subsystem Reviewed', kind: 'input', ref: 'system_area' },
      { h: 'Operational Diagnosis', kind: 'input', ref: 'observations' },
      { h: 'Runbook Action Checks', kind: 'checks', items: ['Audit hash chain verified', 'Fallback determinism tested', 'Rollback plan documented'] },
    ],
  },
];

export interface GenTeamRunRecord {
  id: string;
  deptId: string;
  deptName: string;
  podName: string;
  objective: string;
  workspaceUrl?: string;
  artefactIds: string[];
  agentIdsUsed: string[];
  executedBy: string;
  independent: boolean;
  status: 'COMPLETED' | 'REVERSED';
  at: string;
}

export interface GenTeamWorkspaceState {
  workspaceUrl: string;
  workspaceLabel: string;
  podAssignments: Record<string, string>; // deptId -> pod blueprint id
  runs: GenTeamRunRecord[];
}

const STORAGE_KEY_GENTEAM = 'ia_genteam_workspace';

const DEFAULT_WORKSPACE: GenTeamWorkspaceState = {
  workspaceUrl: 'https://www.genspark.ai',
  workspaceLabel: 'Infinite-AI GenTeam Workspace',
  podAssignments: {
    executive: 'gt-chief-of-staff',
    curriculum: 'gt-curriculum-architect',
    finance: 'gt-unit-econ-analyst',
    legal: 'gt-popia-compliance',
    sales: 'gt-growth-partnerships',
    devops: 'gt-sre-automation',
  },
  runs: [],
};

export function loadGenTeamWorkspace(): GenTeamWorkspaceState {
  if (typeof window === 'undefined') return { ...DEFAULT_WORKSPACE };
  try {
    const raw = localStorage.getItem(STORAGE_KEY_GENTEAM);
    if (!raw) return { ...DEFAULT_WORKSPACE };
    const parsed = JSON.parse(raw) as Partial<GenTeamWorkspaceState>;
    return {
      workspaceUrl: parsed.workspaceUrl || DEFAULT_WORKSPACE.workspaceUrl,
      workspaceLabel: parsed.workspaceLabel || DEFAULT_WORKSPACE.workspaceLabel,
      podAssignments: { ...DEFAULT_WORKSPACE.podAssignments, ...(parsed.podAssignments ?? {}) },
      runs: Array.isArray(parsed.runs) ? parsed.runs : [],
    };
  } catch {
    return { ...DEFAULT_WORKSPACE };
  }
}

export function saveGenTeamWorkspace(state: GenTeamWorkspaceState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_GENTEAM, JSON.stringify({ ...state, runs: state.runs.slice(0, 60) }));
  } catch {
    // ignore storage errors
  }
}

export function blueprintToCustomDef(bp: GenTeamBlueprint, targetDept: string, actorId: string): CustomAgentDef {
  const dept = deptById(targetDept) ? targetDept : bp.recommendedDept;
  return {
    id: newDefId('agent'),
    kind: 'agent',
    dept,
    name: `${bp.roleTitle}`.slice(0, 80),
    summary: bp.summary.slice(0, 220),
    purpose: bp.purpose,
    inputs: bp.inputs.map((i) => ({ ...i })),
    sections: bp.sections.map((s) => ({ ...s })),
    by: actorId,
    at: new Date().toISOString(),
  };
}

/**
 * Parses either a JSON contract object or a structured GenTeam markdown/text spec
 * and clones it into a validated Infinite-AI CustomAgentDef.
 */
export function parseAndCloneGenTeamSpec(rawSpec: string, targetDept: string, actorId: string): CustomAgentDef {
  const trimmed = rawSpec.trim();
  if (!trimmed) throw new Error('Paste a GenTeam agent contract JSON or specification first.');
  if (!deptById(targetDept)) throw new Error('Choose a valid target department.');

  let name = '';
  let summary = '';
  let purpose: Purpose = 'strategy_planning';
  let inputs: InputField[] = [];
  let sections: CSec[] = [];

  if (trimmed.startsWith('{')) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      throw new Error('Could not parse JSON contract. Check syntax or paste plain text specification.');
    }
    name = String(parsed.name ?? parsed.role ?? parsed.title ?? 'Cloned GenTeam Agent').trim().slice(0, 80);
    summary = String(parsed.summary ?? parsed.description ?? parsed.mission ?? 'Cloned GenTeam agent operating under Infinite-AI contract gates.').trim().slice(0, 220);
    const pCandidate = String(parsed.purpose ?? '') as Purpose;
    if (ALL_PURPOSES.includes(pCandidate)) purpose = pCandidate;

    if (Array.isArray(parsed.inputs) && parsed.inputs.length > 0) {
      inputs = parsed.inputs.slice(0, 12).map((item, idx) => {
        if (typeof item === 'string') {
          return { key: keyOf(item) || `field_${idx + 1}`, label: item.slice(0, 60), kind: 'text', required: idx === 0 };
        }
        const obj = item as Record<string, unknown>;
        const label = String(obj.label ?? obj.name ?? `Input ${idx + 1}`).slice(0, 60);
        const kind = obj.kind === 'longtext' || obj.kind === 'number' || obj.kind === 'select' ? obj.kind : 'text';
        const options = kind === 'select' && Array.isArray(obj.options) ? obj.options.map(String).filter(Boolean) : undefined;
        return {
          key: keyOf(String(obj.key ?? label)),
          label,
          kind: options && options.length ? 'select' : kind === 'select' ? 'text' : kind,
          ...(options && options.length ? { options } : {}),
          required: obj.required !== false,
        };
      });
    }
    if (Array.isArray(parsed.sections) && parsed.sections.length > 0) {
      sections = parsed.sections.slice(0, 20).map((s) => {
        const obj = typeof s === 'string' ? { h: s, kind: 'text', text: s } : (s as Record<string, unknown>);
        const h = String(obj.h ?? obj.heading ?? 'Section').slice(0, 80);
        const k = String(obj.kind ?? 'text');
        if (k === 'checks' && Array.isArray(obj.items)) return { h, kind: 'checks', items: obj.items.map(String) };
        if (k === 'bullets' && Array.isArray(obj.items)) return { h, kind: 'bullets', items: obj.items.map(String) };
        if (k === 'steps' && Array.isArray(obj.items)) return { h, kind: 'steps', items: obj.items.map(String) };
        return { h, kind: 'text', text: String(obj.text ?? obj.description ?? 'Generated under cloned contract.') };
      });
    }
  } else {
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const kv = (prefix: string) => lines.find((l) => l.toLowerCase().startsWith(prefix.toLowerCase() + ':'))?.split(':').slice(1).join(':').trim();
    name = (kv('name') ?? kv('role') ?? lines[0]!.replace(/^#+\s*/, '')).slice(0, 80);
    summary = (kv('summary') ?? kv('mission') ?? kv('description') ?? lines.slice(1, 3).join(' ')).slice(0, 220) || 'Cloned from GenTeam workspace agent specification.';
    const pCandidate = (kv('purpose') ?? '') as Purpose;
    if (ALL_PURPOSES.includes(pCandidate)) purpose = pCandidate;
    const rawInputs = (kv('inputs') ?? '').split(',').map((x) => x.trim()).filter(Boolean);
    inputs = rawInputs.map((label, i) => ({ key: keyOf(label) || `input_${i + 1}`, label, kind: i === 0 ? 'longtext' : 'text', required: i === 0 }));
  }

  if (!inputs.length) {
    inputs = [
      { key: 'brief', label: 'Task Brief & Scope', kind: 'longtext', required: true },
      { key: 'deliverable_focus', label: 'Expected Output Focus', kind: 'text', required: false },
    ];
  }

  if (!sections.length) {
    sections = [
      { h: 'Primary Brief & Context', kind: 'input', ref: inputs[0]!.key },
      { h: 'Governance & Quality Gates', kind: 'checks', items: ['Cloned from GenTeam contract', 'POPIA zero-PII verified', 'Auditable & reversible draft'] },
    ];
  }

  const def: CustomAgentDef = {
    id: newDefId('agent'),
    kind: 'agent',
    dept: targetDept,
    name: name || 'Cloned GenTeam Agent',
    summary: summary || 'Cloned GenTeam agent.',
    purpose,
    inputs,
    sections,
    by: actorId,
    at: new Date().toISOString(),
  };

  const problem = checkDef(def);
  if (problem) throw new Error(problem);
  return def;
}

export async function cloneGenTeamBlueprint(store: DefStore, blueprint: GenTeamBlueprint, targetDept: string, actorId: string): Promise<CustomAgentDef> {
  const def = blueprintToCustomDef(blueprint, targetDept, actorId);
  return (await saveDef(store, def)) as CustomAgentDef;
}

export function buildDepartmentLaunchInputs(deptId: string, objective: string): Record<string, Record<string, string>> {
  const d = DEPARTMENTS.find((x) => x.id === deptId);
  if (!d) return {};
  const map: Record<string, Record<string, string>> = {};
  const cleanObjective = objective.trim() || `Run ${d.name} autonomous cycle aligned to AI Operating System Playbook`;
  for (const agent of d.agents) {
    const row: Record<string, string> = {};
    for (const f of agent.inputs) {
      if (f.kind === 'select' && f.options?.length) row[f.key] = f.options[0]!;
      else if (f.kind === 'number') row[f.key] = f.key.includes('school') ? '10' : f.key.includes('fee') ? '4000' : '5';
      else if (f.kind === 'longtext') row[f.key] = cleanObjective;
      else row[f.key] = f.key.includes('school') ? 'Pilot Primary School Cohort (South Africa)' : cleanObjective.slice(0, 100);
    }
    map[agent.id] = row;
  }
  return map;
}

export const newGenTeamRunId = () => newId('gt_run');
