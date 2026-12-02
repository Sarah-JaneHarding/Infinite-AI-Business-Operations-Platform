import { describe, expect, it, vi } from 'vitest';
import { AutonomyService } from '../src/server/autonomy/service';
import type { Runner, RunOutcome } from '../src/server/autonomy/runner';
import type { LedgerStore } from '../src/server/ledgerService';
import type { Rec } from '../src/core/warehouse';
import { AGENTS } from '../src/departments';
import { learningEngine } from '../src/core/learningEngine';
import { compileRccfPrompt, computeBuybackRate, ecosystemEngine, generateDraftStandingOrder } from '../src/core/ecosystemEngine';
import { GENTEAM_BLUEPRINTS, cloneGenTeamBlueprint, parseAndCloneGenTeamSpec } from '../src/core/genteam';
import { customAgents, type DefStore } from '../src/departments/custom';
import { Warehouse, MemoryAdapter } from '../src/core/warehouse';
import { agentById } from '../src/departments';
import { buildDeterministicInterviewReply, buildOpeningInterviewMessage, generateRelevantAgentInputs } from '../src/core/agentInterview';

describe('CEO/Founder solo standing-order activation', () => {
  it('allows proposer to activate immediately when allowSoloActivation permits and logs soloActivation', async () => {
    const agent = AGENTS.find((a) => a.inputs.every((i) => !i.required || i.kind === 'select' || i.kind === 'text'))!;
    const inputs = Object.fromEntries(agent.inputs.filter((i) => i.required).map((i) => [i.key, i.kind === 'select' ? i.options![0]! : 'Term 2 planning']));
    const rows: Record<string, Rec[]> = {};
    const store: LedgerStore = { list: (c) => rows[c] ?? [], append: (c, r) => void (rows[c] ??= []).push(r) };
    const ok: RunOutcome = { outcome: 'submitted', artefactId: 'art_1', checks: [], flags: [] };
    const runner = { run: vi.fn(async () => ok), dryRun: vi.fn(async () => ({ passed: true, results: [] })) } as unknown as Runner;

    const svc = new AutonomyService({
      env: { OPS_AUTONOMY: 'on' },
      store,
      runner,
      allowSoloActivation: (actor) => actor === 'sarah',
    });

    const proposed = await svc.propose('sarah', { name: 'Founder weekly cycle', agentId: agent.id, trigger: { kind: 'request' }, inputs });
    const activated = await svc.activate('sarah', proposed.id, 'Approved by founder');
    expect(activated.status).toBe('ACTIVE');
    expect(activated.activatedBy).toBe('sarah');
    const actLedger = rows['ledger']!.find((e) => e.action === 'autonomy.order.activated');
    expect(actLedger?.detail).toMatchObject({ soloActivation: true });
  });
});

describe('Learning Engine, Playbook & Reversible Independent Decisions', () => {
  it('computes Buyback Rate, compiles RCCF prompts with learned memory, and reverses independent decisions', () => {
    learningEngine.resetAll();
    const rate = computeBuybackRate(1_200_000);
    expect(rate.hourlyValue).toBe(600);
    expect(rate.buybackRate).toBe(150);

    const agent = AGENTS[0]!;
    const before = { title: 'Draft', blocks: [{ type: 'p' as const, text: 'Initial block text' }], meta: {} };
    const after = { title: 'Draft', blocks: [{ type: 'p' as const, text: 'Human verified CAPS Grade 4 sequence' }], meta: {} };
    const diff = learningEngine.recordHumanEditDiff(before, after, agent.id, 'Sarah-Jane Harding', 'art_test');
    expect(diff?.addedBlocks).toHaveLength(1);

    const cand = learningEngine.getCandidateRules()[0]!;
    learningEngine.ratifyRule(cand.id, 'Sarah-Jane Harding');
    const context = learningEngine.getLearningContextForAgent(agent.id);
    expect(context).toContain('Human verified CAPS Grade 4 sequence');

    const prompt = compileRccfPrompt({
      agent,
      taskName: 'Weekly Buyback Audit',
      actorName: 'Sarah-Jane Harding',
      actorRole: 'Founder',
      inputs: { brief: 'Review Term 2 pacing' },
      learningContext: context,
    });
    expect(prompt).toContain('[ROLE]');
    expect(prompt).toContain('[FORMAT & 3-POINT QA GATE]');

    const draftOrder = generateDraftStandingOrder({
      agent,
      taskName: 'Weekly Buyback Audit',
      inputs: { brief: 'Review Term 2 pacing' },
      actorId: 'sarah',
      independentAllowed: true,
    });
    expect(draftOrder.status).toBe('DRAFT');
    expect(draftOrder.independentAllowed).toBe(true);

    const dec = ecosystemEngine.recordDecision({
      agentId: agent.id,
      agentName: agent.name,
      dept: agent.dept,
      taskName: 'Autonomous Brief',
      actorId: 'sarah',
      actorName: 'Sarah-Jane Harding',
      summary: 'Executed autonomously',
      inputsSnapshot: { brief: 'Test' },
    });
    expect(dec.status).toBe('EXECUTED_INDEPENDENTLY');

    const reversed = ecosystemEngine.reverseDecision(dec.id, 'Sarah-Jane Harding', 'Adjusted quarterly focus');
    expect(reversed.status).toBe('REVERSED');
    expect(reversed.auditTrail.some((e) => e.action === 'REVERSED')).toBe(true);
  });
});

describe('GenTeam contract cloning and department integration', () => {
  it('clones blueprints and JSON specs into validated custom agents ready to run in departments', async () => {
    const wh = new Warehouse(new MemoryAdapter());
    await wh.init();
    const store: DefStore = {
      put: (c, r) => wh.put(c, r),
      latest: <T>(c: string, key?: string) => wh.latest<T>(c, key),
    };

    const cloned = await cloneGenTeamBlueprint(store, GENTEAM_BLUEPRINTS[0]!, 'executive', 'sarah');
    expect(cloned.dept).toBe('executive');

    const parsed = parseAndCloneGenTeamSpec(
      JSON.stringify({
        name: 'GenTeam Grade 5 Literacy Evaluator',
        summary: 'Audits weekly literacy intervention drafts.',
        purpose: 'content_review',
        inputs: ['Grade Level', 'Term Outcomes'],
      }),
      'curriculum',
      'sarah',
    );
    await store.put('custom_defs', parsed as unknown as Record<string, unknown> & { id: string });

    const execAgents = customAgents(store, 'executive');
    const currAgents = customAgents(store, 'curriculum');
    expect(execAgents.some((a) => a.id === cloned.id)).toBe(true);
    expect(currAgents.some((a) => a.id === parsed.id)).toBe(true);
  });
});

describe('Agent relevant input generation and conversational chatbot interview', () => {
  it('generates domain-relevant input content matching agent schema and conducts a multi-turn chatbot interview', () => {
    const execAgent = agentById('OPS-EXEC-01') ?? AGENTS[0]!;
    const finAgent = agentById('OPS-FIN-01') ?? AGENTS[0]!;

    const finGenerated = generateRelevantAgentInputs(finAgent, { taskName: 'School Economics Budget', round: 0 });
    for (const f of finAgent.inputs) {
      expect(finGenerated[f.key]?.trim().length).toBeGreaterThan(0);
    }

    const opening = buildOpeningInterviewMessage(execAgent, 'Board Operations Pack', execAgent.summary);
    expect(opening.role).toBe('agent');
    expect(opening.quickReplies?.length).toBeGreaterThan(0);

    // Refuses PII cleanly inside the chatbot interview
    const piiTurn = buildDeterministicInterviewReply(execAgent, {
      taskName: 'Board Operations Pack',
      userMessage: 'Contact learner Sipho at sipho@school.co.za or 0821234567',
      currentValues: {},
      history: [{ role: 'agent', text: opening.text }],
    });
    expect(piiTurn.flags).toContain('pii_blocked');
    expect(Object.keys(piiTurn.extractedInputs)).toHaveLength(0);

    // Extracts natural chat answer and drafts remaining fields cleanly
    const turn1 = buildDeterministicInterviewReply(execAgent, {
      taskName: 'Board Operations Pack',
      userMessage: '2026-Q2 Term 2',
      currentValues: {},
      history: [{ role: 'agent', text: opening.text }],
    });
    expect(Object.keys(turn1.extractedInputs).length).toBeGreaterThan(0);

    const turn2 = buildDeterministicInterviewReply(execAgent, {
      taskName: 'Board Operations Pack',
      userMessage: 'Draft relevant input content for all remaining fields',
      currentValues: turn1.extractedInputs,
      history: [{ role: 'agent', text: turn1.reply }],
    });
    const combined = { ...turn1.extractedInputs, ...turn2.extractedInputs };
    for (const reqField of execAgent.inputs.filter((f) => f.required)) {
      expect(combined[reqField.key]?.trim().length).toBeGreaterThan(0);
    }
    expect(turn2.readyToCompile).toBe(true);
  });
});
