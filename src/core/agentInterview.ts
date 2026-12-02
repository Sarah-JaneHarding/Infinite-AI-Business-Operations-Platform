import type { AgentContract, InputField } from './agent';
import { detectPii } from './guardrails/pii';

export interface InterviewMessage {
  id: string;
  role: 'agent' | 'user';
  text: string;
  at: string;
  capturedKeys?: string[];
  quickReplies?: string[];
}

export interface InterviewTurnResult {
  reply: string;
  extractedInputs: Record<string, string>;
  clarifyingSummary?: string;
  nextMissingKeys: string[];
  readyToCompile: boolean;
  quickReplies: string[];
  generatedWith: string;
  flags?: string[];
}

interface DeptDomainPack {
  schools: string[];
  periods: string[];
  frameworks: string;
  objectives: string[];
  outcomes: string[];
  risks: string[];
  sources: string[];
}

const DEPT_PACKS: Record<string, DeptDomainPack> = {
  executive: {
    schools: ['South African Primary Cohort (15 schools)', 'Gauteng & KZN Pilot Cluster (25 schools)', 'Western Cape Quintile 4–5 Network (10 schools)'],
    periods: ['2026-Q2 (Term 2)', '2026-Q3 (Term 3)', 'FY 2026 H2'],
    frameworks: 'AI Company Operating System Playbook · Buyback Loop · Dual Governance',
    objectives: [
      'Reclaim 12+ leadership hours weekly by delegating recurring reporting to audited Standing Orders',
      'Standardize weekly board visibility across all 16 business departments',
      'Accelerate school onboarding capacity without compromising POPIA §72 human approval gates',
    ],
    outcomes: ['Executive pack signed off on schedule', 'Clear Red/Amber department escalation paths', 'Zero unsourced financial projections'],
    risks: ['Delayed school onboarding bottleneck', 'Unreviewed standing-order drift', 'API token usage spike on multi-school rollouts'],
    sources: ['CEO Weekly Review Log', 'Data Warehouse Snapshot', 'Board Directive v1.4'],
  },
  curriculum: {
    schools: ['Primary School Cohort — Grade 4–6 Mathematics & Home Language', 'Foundation Phase Literacy Cohort (Grades R–3)', 'Intermediate Phase STEM & CAPS Alignment Cohort'],
    periods: ['Term 2 (Weeks 1–10)', 'Term 3 (Weeks 1–10)', 'Academic Year 2026'],
    frameworks: 'DBE CAPS · Annual Teaching Plan (ATP) · SIAS Tiered Support · PIRLS Literacy',
    objectives: [
      'Deliver DBE CAPS aligned pacing guides with Concrete-Representational-Abstract (CRA) scaffolding',
      'Embed SIAS Tier 1–3 differentiation without storing learner identities',
      'Equip Heads of Department with educator-ratifiable weekly intervention templates',
    ],
    outcomes: ['Term ATP milestone coverage verified', 'HOD review & educator sign-off complete', 'Zero learner PII inside generated curriculum drafts'],
    risks: ['Term pacing slippage across multi-grade classrooms', 'Incomplete home-language decodable scaffolding', 'Teacher cognitive overload during assessment weeks'],
    sources: ['DBE CAPS Circular & ATP Schedule', 'SIAS National Policy Handbook', 'Internal Curriculum Repository'],
  },
  finance: {
    schools: ['15-School Baseline Cohort (R4,000/mo model)', '40-School Provincial Cluster (R4,000/mo)', '5-School Early Pilot Bundle'],
    periods: ['2026-Q2 Monthly Close', 'FY 2026–2027 Budget Cycle', 'Term 2 Cashflow Window'],
    frameworks: 'SA IFRS / Companies Act · 15% VAT · AWS af-south-1 Unit Economics',
    objectives: [
      'Model cost per school using the R4,000/mo baseline subscription and Cape Town AWS hosting overhead',
      'Track API inference margin across active model tiers with explicit estimate disclaimers',
      'Maintain 80%+ gross margin visibility across expanding district cohorts',
    ],
    outcomes: ['Monthly unit-economics schedule verified', 'VAT & tax reserve schedule prepared for review', 'Per-school API burn variance documented'],
    risks: ['Unbudgeted LLM token spikes on complex long-context workloads', 'SGB termly payment timing delays', 'USD/ZAR cloud infrastructure exchange variance'],
    sources: ['School Quote Calculator Baseline', 'AWS Cape Town (af-south-1) Billing Schedule', 'Management Accounts Ledger'],
  },
  legal: {
    schools: ['Public & Independent Primary Schools (POPIA §72 Scope)', 'Multi-Campus School Trust', 'Provincial District Pilot Group'],
    periods: ['2026 Compliance Audit Cycle', 'Term 2 Regulatory Review', 'Q2 Governance Window'],
    frameworks: 'POPIA §72 · PAIA Manual · SACE Guidelines · Children’s Act',
    objectives: [
      'Enforce South African data residency in AWS af-south-1 and strict pre-model de-identification',
      'Validate School Governing Body (SGB) Service Agreements and parental consent notice templates',
      'Verify operator sub-processor boundaries across Model Hub and GenTeam workflows',
    ],
    outcomes: ['Zero-PII gate confirmed active', 'Information Regulator readiness checklist verified', 'SGB contract clause updates drafted for attorney review'],
    risks: ['Cross-border metadata exposure via third-party tools', 'Missing written consent prior to marketing case study publication', 'Outdated PAIA contact schedules'],
    sources: ['POPIA Section 72 Compliance Policy', 'SGB Master Service Agreement', 'Information Officer Register'],
  },
  security: {
    schools: ['All Production School Tenants (af-south-1)', 'Platform Admin & Model Hub Boundary', 'Pilot Onboarding Environment'],
    periods: ['2026-Q2 Security Posture Review', 'Monthly Vulnerability Window', 'Incident Drill Cycle'],
    frameworks: 'POPIA Security Safeguards · ISO 27001 Controls · Zero-Trust Tenant Isolation',
    objectives: [
      'Audit tenant isolation boundaries and hash-chained ledger verification',
      'Verify de-identification guardrails block SA 13-digit IDs, phone numbers, and emails',
      'Confirm incident rollback and Standing Order reversal procedures pass deterministic checks',
    ],
    outcomes: ['Input/output guardrail tests 100% passing', 'Hash-chain integrity verified', 'Key rotation and least-privilege scopes confirmed'],
    risks: ['Prompt injection in uploaded policy text', 'Unattested model endpoint configuration', 'Stale access tokens across shared devices'],
    sources: ['Guardrail Engine Audit Log', 'SHA-256 Ledger Export', 'Security Runbook v2'],
  },
};

function packFor(dept: string): DeptDomainPack {
  return (
    DEPT_PACKS[dept] ?? {
      schools: ['Primary School Pilot Cohort (South Africa)', 'Provincial Multi-School Cluster', 'Independent School Network'],
      periods: ['2026-Q2 (Term 2)', '2026-Q3 (Term 3)', 'Monthly Operations Cycle'],
      frameworks: 'Infinite-AI Departmental Playbook · POPIA §72 · Law 02 Human Gate',
      objectives: [
        `Deliver structured, human-ratifiable ${dept} operational output grounded in verified platform sources`,
        `Automate recurring ${dept} prep work via the Buyback Loop while preserving human sign-off`,
        `Eliminate manual bottlenecks across ${dept} handoffs and Data Warehouse documentation`,
      ],
      outcomes: ['Clear human-approved deliverable ready for export', 'Cross-department handoff documented', 'Full audit trail recorded in ledger'],
      risks: ['Missing source citations requiring human confirmation', 'Ambiguous owner or due date', 'PII inadvertently pasted into operational notes'],
      sources: ['Operations Platform Data Warehouse', 'Department Playbook Guidelines', 'Reviewed Prior Artefact'],
    }
  );
}

function pipeRowExample(schema: string, pack: DeptDomainPack, round: number, agentName: string, taskContext: string): string {
  const cols = schema.split('|').map((c) => c.trim());
  const rows: string[] = [];
  for (let idx = 0; idx < 3; idx++) {
    const r = (round + idx) % 3;
    const rowCols = cols.map((col) => {
      const c = col.toLowerCase();
      if (c.includes('date') || c.includes('when') || c.includes('due')) return `2026-0${5 + ((idx + round) % 4)}-${10 + idx * 5}`;
      if (c.includes('reach')) return String(250 + r * 150);
      if (c.includes('impact')) return String(2 + (r % 2));
      if (c.includes('confidence')) return String(75 + r * 10);
      if (c.includes('effort')) return String(2 + r);
      if (c.includes('channel')) return ['LinkedIn', 'Email', 'School Principal Brief'][r]!;
      if (c.includes('stage')) return ['Researching', 'Contacted', 'In talks'][r]!;
      if (c.includes('owner') || c.includes('role')) return ['Founder / CEO', 'Academic HOD', 'Operations Lead'][r]!;
      if (c.includes('source') || c.includes('page') || c.includes('section')) return pack.sources[r] ?? 'Data Warehouse Verified Record';
      if (c.includes('trigger')) return ['Margin drops below 78%', 'Review backlog exceeds 48h', 'Teacher adoption < 65%'][r]!;
      if (c.includes('count') || c.includes('number') || c.includes('score')) return String(12 + r * 7);
      if (c.includes('status') || c.includes('result')) return ['Verified', 'On track', 'Needs human sign-off'][r]!;
      if (c.includes('category') || c.includes('topic') || c.includes('name') || c.includes('question')) {
        if (idx === 0 && taskContext) return `${taskContext.slice(0, 42)} (${idx + 1})`;
        return `${agentName.split(' ')[0]} Item ${idx + 1}: ${pack.outcomes[r]?.slice(0, 36) ?? 'Core deliverable'}`;
      }
      if (c.includes('action') || c.includes('what happens')) return pack.objectives[r]!.slice(0, 68);
      if (c.includes('assumption') || c.includes('fact') || c.includes('statement')) return pack.objectives[r]!.slice(0, 68);
      return `${col}: ${pack.outcomes[r]?.slice(0, 42) ?? 'Aligned to baseline'}`;
    });
    rows.push(rowCols.join(' | '));
  }
  return rows.join('\n');
}

export function generateInputValueForField(
  field: InputField,
  agent: AgentContract,
  opts: { taskName?: string; userContext?: string; round?: number } = {},
): string {
  const round = opts.round ?? 0;
  const pack = packFor(agent.dept);
  const k = field.key.toLowerCase();
  const l = field.label.toLowerCase();
  const combined = `${k} ${l}`;
  const cleanUser = (opts.userContext ?? '').trim();
  const taskFocus = (opts.taskName ?? `${agent.name} Standard Protocol`).trim();

  if (field.kind === 'select' && field.options?.length) {
    return field.options[round % field.options.length]!;
  }

  if (field.kind === 'number') {
    if (combined.includes('fee') || combined.includes('price') || combined.includes('rate')) return '4000';
    if (combined.includes('learner') || combined.includes('student')) return String(420 + (round % 3) * 60);
    if (combined.includes('educator') || combined.includes('teacher')) return String(22 + (round % 3) * 4);
    if (combined.includes('school') || combined.includes('tenant')) return String(10 + (round % 4) * 5);
    if (combined.includes('budget') || combined.includes('cost')) return String(850 + (round % 3) * 350);
    if (combined.includes('day') || combined.includes('week')) return String(14 + (round % 3) * 7);
    if (combined.includes('percent') || combined.includes('%') || combined.includes('conf')) return String(85);
    return String(10 + (round % 5) * 5);
  }

  // Match structured pipe-delimited instructions in labels/help
  const pipeMatch = `${field.label} ${field.help ?? ''}`.match(/one per line:\s*([^\n.]+)/i);
  if (pipeMatch && pipeMatch[1] && pipeMatch[1].includes('|')) {
    return pipeRowExample(pipeMatch[1], pack, round, agent.name, cleanUser || taskFocus);
  }

  if (field.kind === 'longtext') {
    if (combined.includes('risk') || combined.includes('blocker') || combined.includes('challenge')) {
      return [
        `• ${pack.risks[round % pack.risks.length]}`,
        `• ${pack.risks[(round + 1) % pack.risks.length]}`,
        `• Mitigation: Enforce POPIA §72 boundary & human ratification prior to activation`,
      ].join('\n');
    }
    if (combined.includes('option') || combined.includes('scenario') || combined.includes('alternative')) {
      return [
        `1. Recommended path: Automate drafting via ${agent.id} with human review gate`,
        `2. Phased pilot: Validate with 5 primary schools for 30 days before district rollout`,
        `3. Rollback option: Keep manual workflow active until quality score >= 95%`,
      ].join('\n');
    }
    if (combined.includes('criteria') || combined.includes('policy') || combined.includes('rule') || combined.includes('compliance')) {
      return `1. Compliance: ${pack.frameworks}\n2. Privacy: Zero learner PII or ID numbers anywhere in prompt/output\n3. Governance: Human review & reversal trail logged`;
    }
    if (combined.includes('evidence') || combined.includes('proof') || combined.includes('fact') || combined.includes('usage')) {
      return `Source: ${pack.sources[round % pack.sources.length]}\nObserved Baseline: ${pack.objectives[round % pack.objectives.length]}\nNote: All figures require human confirmation before external release.`;
    }
    if (combined.includes('ticket') || combined.includes('problem') || combined.includes('question')) {
      return `Operational enquiry regarding ${taskFocus}. School staff requested step-by-step guidance aligned with ${pack.frameworks}. No learner names or personal identifiers included.`;
    }

    const focusLine = cleanUser
      ? `Operator Focus: ${cleanUser}`
      : `Task Focus: ${taskFocus} (${agent.framework})`;
    return [
      focusLine,
      `Primary Objective: ${pack.objectives[round % pack.objectives.length]}`,
      `Target Outcome: ${pack.outcomes[round % pack.outcomes.length]}`,
      `Compliance Baseline: ${pack.frameworks} · Hosted in AWS af-south-1 (Cape Town)`,
    ].join('\n');
  }

  // Short text field heuristics
  if (combined.includes('period') || combined.includes('quarter') || combined.includes('month') || combined.includes('date') || combined.includes('start')) {
    return pack.periods[round % pack.periods.length]!;
  }
  if (combined.includes('school') || combined.includes('district') || combined.includes('partner') || combined.includes('funder')) {
    return pack.schools[round % pack.schools.length]!;
  }
  if (combined.includes('audience') || combined.includes('attendee') || combined.includes('stakeholder')) {
    return ['School Principal, Academic HOD & SGB Governance Chair', 'Founder / CEO & Department Leads', 'District Curriculum Advisor & Educator Cohort'][round % 3]!;
  }
  if (combined.includes('duration') || combined.includes('timeline')) {
    return ['Term 2 (10 weeks)', '30-Day Pilot Window', '6 Weeks (2 Review Checkpoints)'][round % 3]!;
  }
  if (combined.includes('curr') || combined.includes('mon')) return 'ZAR (South African Rand)';
  if (combined.includes('link') || combined.includes('url')) return 'https://infinite-ai.co.za (Internal Policy Reference)';
  if (combined.includes('tender') || combined.includes('ref')) return `INF-${agent.dept.toUpperCase()}-2026-0${round + 1}`;
  if (combined.includes('title') || combined.includes('decision') || combined.includes('name') || combined.includes('goal') || combined.includes('objective') || combined.includes('purpose')) {
    return cleanUser ? `${taskFocus}: ${cleanUser.slice(0, 72)}` : `${taskFocus} (${pack.periods[round % pack.periods.length]})`;
  }
  if (combined.includes('ci') || combined.includes('status')) return 'Green — all automated checks passing (local snapshot)';

  return cleanUser ? `${cleanUser.slice(0, 80)} (${agent.framework})` : `${agent.name} — ${pack.periods[round % pack.periods.length]}`;
}

export function generateRelevantAgentInputs(
  agent: AgentContract,
  opts: { taskName?: string; taskDescription?: string; userContext?: string; currentValues?: Record<string, string>; round?: number; onlyKeys?: string[] } = {},
): Record<string, string> {
  const out: Record<string, string> = {};
  const onlySet = opts.onlyKeys ? new Set(opts.onlyKeys) : null;
  for (const field of agent.inputs) {
    if (onlySet && !onlySet.has(field.key)) continue;
    out[field.key] = generateInputValueForField(field, agent, opts);
  }
  return out;
}

export function buildOpeningInterviewMessage(agent: AgentContract, taskName: string, taskDescription: string): InterviewMessage {
  const reqFields = agent.inputs.filter((i) => i.required);
  const firstField = reqFields[0] ?? agent.inputs[0];
  const reqList = reqFields.length
    ? reqFields.map((f) => `• **${f.label}**${f.kind === 'select' && f.options ? ` (${f.options.join(' / ')})` : ''}`).join('\n')
    : '• Any context, constraints, or goals you want included';

  const quickReplies = [
    'Draft relevant input content for all fields',
    ...(firstField ? [`Suggest options for "${firstField.label}"`] : []),
    'Keep scope focused on a 10-school South African primary pilot',
  ];

  const firstPrompt = firstField
    ? `To get started, what should I put for **${firstField.label}**? (Or reply naturally with your full brief and I will fill the matching fields for you.)`
    : 'Tell me your goal or constraints for this run and I will prepare the draft prompt.';

  return {
    id: `msg_${Date.now()}_open`,
    role: 'agent',
    at: new Date().toISOString(),
    quickReplies,
    text: `Hello! I'm **${agent.name}** (${agent.id}), acting under **${agent.framework}**.\n\nWe're preparing **${taskName}** — ${taskDescription}\n\nTo assemble a compliant, grounded draft prompt, I need to collect:\n${reqList}\n\n${firstPrompt}`,
  };
}

function tryExtractInputsFromMessage(
  agent: AgentContract,
  userMessage: string,
  currentValues: Record<string, string>,
  targetField?: InputField,
): Record<string, string> {
  const trimmed = userMessage.trim();
  const lower = trimmed.toLowerCase();
  const extracted: Record<string, string> = {};

  // 1. Check select options mentioned directly in message
  for (const f of agent.inputs) {
    if (f.kind === 'select' && f.options?.length) {
      const match = f.options.find((opt) => lower.includes(opt.toLowerCase()));
      if (match) extracted[f.key] = match;
    }
  }

  // 2. Check explicit "key: value" or "label: value" lines
  for (const line of trimmed.split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon > 1 && colon < 45) {
      const lhs = line.slice(0, colon).trim().toLowerCase();
      const rhs = line.slice(colon + 1).trim();
      if (rhs) {
        const matchedField = agent.inputs.find(
          (f) => f.key.toLowerCase() === lhs || f.label.toLowerCase().includes(lhs),
        );
        if (matchedField) extracted[matchedField.key] = rhs;
      }
    }
  }

  // 3. Check numbers if a numeric field is missing or targeted
  const nums = trimmed.match(/\b\d+(?:\.\d+)?\b/g);
  if (nums?.length) {
    const numFields = agent.inputs.filter((f) => f.kind === 'number' && !currentValues[f.key] && !extracted[f.key]);
    if (targetField?.kind === 'number' && !extracted[targetField.key]) {
      extracted[targetField.key] = nums[0]!;
    } else if (numFields.length === 1) {
      extracted[numFields[0]!.key] = nums[0]!;
    }
  }

  // 4. Period / school hints
  const periodField = agent.inputs.find((f) => /period|quarter|term|month|date/i.test(`${f.key} ${f.label}`) && !currentValues[f.key]);
  const termMatch = trimmed.match(/\b(?:Term\s*[1-4]|202\d-?Q[1-4]|Q[1-4]\s*202\d)\b/i);
  if (periodField && termMatch && !extracted[periodField.key]) {
    extracted[periodField.key] = termMatch[0];
  }

  // 5. If user replied directly to the agent's current target question and nothing mapped it yet, assign sensibly
  if (targetField && !extracted[targetField.key]) {
    if (targetField.kind === 'select' && targetField.options?.length) {
      const idxNum = parseInt(trimmed, 10);
      if (idxNum >= 1 && idxNum <= targetField.options.length) {
        extracted[targetField.key] = targetField.options[idxNum - 1]!;
      }
    } else if (targetField.kind !== 'number' && trimmed.length >= 2) {
      extracted[targetField.key] = trimmed;
    }
  }

  // 6. If message is rich/descriptive (>35 chars) and a required longtext field is still empty, capture there too
  const emptyLong = agent.inputs.find((f) => f.kind === 'longtext' && !currentValues[f.key] && !extracted[f.key]);
  if (emptyLong && trimmed.length >= 35 && !Object.values(extracted).includes(trimmed)) {
    extracted[emptyLong.key] = trimmed;
  }

  return extracted;
}

export function buildDeterministicInterviewReply(
  agent: AgentContract,
  opts: {
    taskName: string;
    userMessage: string;
    currentValues: Record<string, string>;
    history: { role: 'agent' | 'user'; text: string }[];
    round?: number;
  },
): InterviewTurnResult {
  const cleanMsg = opts.userMessage.trim();
  const pii = detectPii(cleanMsg);
  if (pii.length > 0) {
    return {
      reply: `I paused before storing that message because POPIA guardrails detected potential personal data (${[...new Set(pii.map((p) => p.kind))].join(', ')}). Please rephrase using roles or pseudonymous school/cohort names instead of names, emails, phone numbers, or ID numbers.`,
      extractedInputs: {},
      nextMissingKeys: agent.inputs.filter((f) => f.required && !opts.currentValues[f.key]?.trim()).map((f) => f.key),
      readyToCompile: false,
      quickReplies: ['Draft compliant de-identified input content for all fields'],
      generatedWith: 'local-guardrail',
      flags: ['pii_blocked'],
    };
  }

  const missingBefore = agent.inputs.filter((f) => f.required && !opts.currentValues[f.key]?.trim());
  const firstAnyMissing = missingBefore[0] ?? agent.inputs.find((f) => !opts.currentValues[f.key]?.trim());
  const lower = cleanMsg.toLowerCase();

  // Check if the user is asking the agent to generate/suggest relevant content
  const wantsDraftAll =
    /draft relevant|generate.*content|fill.*(all|fields|remaining)|auto-?fill|use.*baseline|suggest.*all/i.test(lower);
  const wantsFieldSuggest =
    firstAnyMissing && (/suggest|draft|help|what should|example|fill this/i.test(lower) || lower === '?');

  let extractedInputs: Record<string, string> = {};
  const round = (opts.round ?? 0) + opts.history.filter((m) => m.role === 'user').length;

  if (wantsDraftAll) {
    const emptyKeys = agent.inputs.filter((f) => !opts.currentValues[f.key]?.trim()).map((f) => f.key);
    const targetKeys = emptyKeys.length > 0 ? emptyKeys : agent.inputs.map((f) => f.key);
    extractedInputs = generateRelevantAgentInputs(agent, {
      taskName: opts.taskName,
      userContext: cleanMsg,
      currentValues: opts.currentValues,
      round,
      onlyKeys: targetKeys,
    });
  } else if (wantsFieldSuggest && firstAnyMissing) {
    extractedInputs[firstAnyMissing.key] = generateInputValueForField(firstAnyMissing, agent, {
      taskName: opts.taskName,
      userContext: cleanMsg,
      round,
    });
  } else {
    extractedInputs = tryExtractInputsFromMessage(agent, cleanMsg, opts.currentValues, firstAnyMissing);
  }

  const merged = { ...opts.currentValues, ...extractedInputs };
  const nextMissing = agent.inputs.filter((f) => f.required && !merged[f.key]?.trim()).map((f) => f.key);
  const optionalMissing = agent.inputs.filter((f) => !f.required && !merged[f.key]?.trim()).map((f) => f.key);
  const capturedLabels = Object.keys(extractedInputs)
    .map((k) => agent.inputs.find((i) => i.key === k)?.label ?? k);

  const capturedNote = capturedLabels.length
    ? `Got it — I've updated **${capturedLabels.join(', ')}**.`
    : `Thanks — I've added your note to the clarifying context for this run.`;

  if (nextMissing.length === 0) {
    const optionalHint = optionalMissing.length
      ? ` Optional fields (**${optionalMissing.map((k) => agent.inputs.find((i) => i.key === k)?.label ?? k).join(', ')}**) can also be auto-drafted if helpful.`
      : '';
    return {
      reply: `${capturedNote}\n\nAll required inputs for **${opts.taskName}** are now complete!${optionalHint} You can ask me to refine any field, or click **Compile & Generate Draft Prompt** when ready.`,
      extractedInputs,
      clarifyingSummary: cleanMsg,
      nextMissingKeys: [],
      readyToCompile: true,
      quickReplies: optionalMissing.length
        ? ['Fill optional fields with relevant content', 'Refine executive tone & compliance checks']
        : ['Ready — generate my draft prompt'],
      generatedWith: 'local-interviewer',
      flags: ['deterministic'],
    };
  }

  const nextField = agent.inputs.find((f) => f.key === nextMissing[0])!;
  const suggestionSample = generateInputValueForField(nextField, agent, {
    taskName: opts.taskName,
    userContext: cleanMsg,
    round,
  });

  const optionsHint = nextField.kind === 'select' && nextField.options?.length
    ? ` (choose from: ${nextField.options.join(', ')})`
    : '';

  return {
    reply: `${capturedNote}\n\nNext (${agent.inputs.length - nextMissing.length} of ${agent.inputs.length} core items captured): What would you like for **${nextField.label}**${optionsHint}?\n\n*Suggested direction:* "${suggestionSample.split('\n')[0]!.slice(0, 110)}"`,
    extractedInputs,
    clarifyingSummary: !capturedLabels.length ? cleanMsg : undefined,
    nextMissingKeys: nextMissing,
    readyToCompile: false,
    quickReplies: [
      `Use suggestion for "${nextField.label}"`,
      'Draft relevant input content for all remaining fields',
    ],
    generatedWith: 'local-interviewer',
    flags: ['deterministic'],
  };
}
