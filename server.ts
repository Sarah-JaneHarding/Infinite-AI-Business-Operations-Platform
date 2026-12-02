import 'dotenv/config';
import express, { type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import path from 'node:path';
import { GithubReader, liveFacts, type LiveStatus } from './src/connector/github';
import { lookup } from 'node:dns/promises';
import { checkTarget, isPrivateIp, parseAllowlist, payloadFor, sign } from './src/server/outbound';
import { summariseEvent, verifySignature, type EcoEvent } from './src/connector/webhook';
import { ProposalPublisher, proposalFromArtefact, PublishRefused } from './src/connector/proposals';
import { FileStore } from './src/server/fileAdapter';
import { authenticate, parseAuth } from './src/server/auth';
import { Rejected, validateAppend, type AppendCtx } from './src/server/validate';
import { parseSigners, parseSigningPolicy, singleSignerReport, type Signer } from './src/server/signing';
import type { SigningPolicy } from './src/core/signing';
import { RateLimiter } from './src/server/rate';
import { pageLimiter } from './src/server/pageLimit';
import { appendLedger } from './src/server/ledgerService';
import { ratifiedProblem } from './src/server/finality';
import { AutonomyService } from './src/server/autonomy/service';
import { makeRunner } from './src/server/autonomy/runner';
import { autonomyRoutes } from './src/server/autonomyRoutes';
import { parseRoles, requestLimits, requireRole, rolesOf, securityHeaders, type RoleTable } from './src/server/security';
import { snapshotFacts } from './src/connector/snapshot';
import { randomUUID } from 'node:crypto';
import { calendarFeed, ceoStateFromStore, CEO_COLLECTIONS, tokenOk } from './src/server/ceoServer';
import { parseInbound } from './src/core/ceo/guard';
import { digestText } from './src/core/ceo/digest';
import type { Artefact } from './src/core/platform';
import type { Rec } from './src/core/warehouse';
import { ModelHub } from './src/server/models/hub';
import { AGENTS, DEPARTMENTS } from './src/departments';
import { checkRegistry, formatProblems } from './src/core/contract';
import { modelRoutes } from './src/server/modelRoutes';
import { loadAll } from './src/library/loadAll';
import { readFileSync } from 'node:fs';
import type { Store } from './src/core/documents';
import { oqRoutes } from './src/server/oqRoutes';
import { PrWriter } from './src/connector/prWriter';
import { loadSeed } from './src/oq/ingest';
import { ingest as ingestOq } from './src/oq/ingest';
import { REPO_SLUGS } from './src/oq/plan';
import { platformRoutes } from './src/server/platformRoutes';
import { genteamRoutes } from './src/server/genteamRoutes';

const env = process.env;
const REPO = env.ECOSYSTEM_REPO ?? 'Sarah-JaneHarding/infinite-ai-ecosystem';

// Port 3000 is required by AI Studio dev server / Nginx reverse proxy (when PORT=8080 in dev, Nginx proxies 8080 -> 3000).
const PORT = env.NODE_ENV === 'production'
  ? (Number(env.PORT) || 3000)
  : (env.PORT && Number(env.PORT) !== 8080 ? Number(env.PORT) : 3000);
const HOST = env.HOST || '0.0.0.0';

let auth: ReturnType<typeof parseAuth>;
try {
  auth = parseAuth(env);
} catch (err) {
  console.error(`FATAL: ${(err as Error).message}`);
  process.exit(1);
}

// The signer registry and the signing mode fail closed in the same way: a bad value stops the boot.
let signers: Signer[];
let signing: SigningPolicy;
try {
  signers = parseSigners(env.OPS_SIGNERS, auth, DEPARTMENTS.map((d) => d.id));
  signing = parseSigningPolicy(env, signers, auth);
} catch (err) {
  console.error(`FATAL: ${(err as Error).message}`);
  process.exit(1);
}

// A built-in agent that breaks its contract stops the boot: better no server than an agent without its promises.
const contractProblems = checkRegistry(AGENTS, { departments: DEPARTMENTS.map((d) => d.id) });
if (Object.keys(contractProblems).length) {
  console.error(`FATAL: agent contracts do not hold:\n${formatProblems(contractProblems)}`);
  process.exit(1);
}

const store = new FileStore();
const reader = new GithubReader(REPO, env.GITHUB_TOKEN);
const publisher = new ProposalPublisher(REPO, env.GITHUB_TOKEN, env.OPS_ALLOW_ECOSYSTEM_WRITES === 'true');
let hub: ModelHub;
try {
  hub = new ModelHub({ env, store, limiter: new RateLimiter(20, 60_000) });
} catch (err) {
  console.error(`FATAL: model hub configuration: ${(err as Error).message}`);
  process.exit(1);
}

/**
 * The validation context for one append. Both write paths (POST /api/warehouse and server-side writes such as the
 * autonomy runner's) build it here, so the signing policy, registry, roles and clock they pass cannot drift apart.
 * Only the HTTP route can carry a re-authentication; a server-side write never does.
 */
const signingCtx = (actor: string | null, reauthed: boolean): AppendCtx => ({ actor, store, roles: rolesOf(roles, actor), signing, signers, reauthed, now: new Date() });

/** A server-side write takes the same validated, serialised path a client write takes. */
const appendValidated = (collection: string, rec: Rec, actor: string) => serial(async () => {
  const v = await validateAppend(collection, rec, signingCtx(actor, false));
  store.append(collection, v);
});
let roles: RoleTable;
try {
  roles = parseRoles(env.OPS_ROLES, auth);
} catch (err) {
  console.error(`FATAL: ${(err as Error).message}`);
  process.exit(1);
}

const canActorSoloActivate = (actor: string | null): boolean => {
  if (!actor || actor.startsWith('auto:')) return false;
  if (signing.mode === 'solo') return true;
  if (roles !== null && roles.get(actor)?.has('officer')) return true;
  if (auth.mode === 'users' && auth.users.length === 1 && auth.users[0]!.id === actor) return true;
  return false;
};

let autonomy: AutonomyService;
try {
  autonomy = new AutonomyService({
    env,
    store,
    allowSoloActivation: (actor) => canActorSoloActivate(actor),
    runner: makeRunner({ store, appendValidated, hub, facts: () => ({ ...snapshotFacts(), ...(cache ? liveFacts(cache.status) : {}) }) }),
  });
} catch (err) {
  console.error(`FATAL: autonomy configuration: ${(err as Error).message}`);
  process.exit(1);
}
const perMinute = Number(env.OPS_RATE_PER_MINUTE) > 0 ? Number(env.OPS_RATE_PER_MINUTE) : 300;
const limits = requestLimits({ perMinute, badTokensPerMinute: 10 });
const pageLimit = pageLimiter(perMinute);

const app = express();
app.disable('x-powered-by');
// Behind one reverse proxy, set OPS_TRUST_PROXY=1 so limits see the caller's address, not the proxy's.
if (env.OPS_TRUST_PROXY === '1' || env.VERCEL === '1') app.set('trust proxy', 1);
app.use(securityHeaders({ csp: env.NODE_ENV === 'production', hsts: env.OPS_HSTS === 'on' }));
app.use('/api', limits.general); // before the webhook and health too: every API address is limited

/** Express 4 does not catch a rejected async handler; this routes it to the error handler instead of crashing. */
const wrap = (fn: (req: Request, res: Response) => unknown): RequestHandler => (req, res, next) => {
  Promise.resolve().then(() => fn(req, res)).catch(next);
};
const actorOf = (res: Response) => res.locals.actor as string | null;

/** Appends are checked against the current state, so they run one at a time. Ledger appends have their own queue (see `tails` in ledgerService.ts). */
let tail: Promise<unknown> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>): Promise<T> => {
  const run = tail.then(fn, fn);
  tail = run.catch(() => undefined);
  return run;
};

// ---- public: health (liveness probe, booleans only) ----
app.get('/api/health', (_q, res) => res.json({
  ok: true,
  repo: REPO,
  auth: auth.mode,
  githubToken: Boolean(env.GITHUB_TOKEN),
  llm: hub.anyReady(),
  autonomy: autonomy.enabled,
  roles: roles !== null,
  ecosystemWrites: env.OPS_ALLOW_ECOSYSTEM_WRITES === 'true',
  prWrites: env.OPS_ALLOW_PR_WRITES === 'true' && Boolean(env.GITHUB_WRITE_TOKEN),
  webhook: Boolean(env.GITHUB_WEBHOOK_SECRET),
  inbound: (env.OPS_INBOUND_SECRET ?? '').length >= 16,
  calendarFeed: (env.OPS_CALENDAR_TOKEN ?? '').length >= 24,
  outbound: parseAllowlist(env.OPS_OUTBOUND_ALLOWLIST).length > 0,
  genspark: Boolean(env.GENSPARK_API_KEY?.trim() || env.GENSPARK_WORKSPACE_URL?.trim())
}));

// ---- webhook first: it needs the RAW body for the HMAC, and is authenticated by that signature ----
const events: EcoEvent[] = [];
app.post('/api/connector/webhook', express.raw({ type: '*/*', limit: '1mb' }), wrap(async (req, res) => {
  const secret = env.GITHUB_WEBHOOK_SECRET ?? '';
  const body = (req.body as Buffer).toString('utf8');
  if (!(await verifySignature(secret, body, req.header('x-hub-signature-256')))) return res.status(401).json({ error: 'bad signature' });
  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return res.status(400).json({ error: 'body is not JSON' });
  }
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return res.status(400).json({ error: 'payload must be a JSON object' });
  const ev = summariseEvent(req.header('x-github-event') ?? 'unknown', payload as Record<string, unknown>);
  events.unshift(ev);
  events.length = Math.min(events.length, 100);
  store.append('connector_events', { id: `ev_${Date.now()}`, ...ev });
  cache = null; // next status call refetches
  // A signed event can start the active standing orders listening for it. Not awaited: the webhook answers GitHub at once.
  void autonomy.onEvent(ev.kind).catch((e: Error) => console.error('autonomy event failed:', e.message));
  res.json({ ok: true });
}));

// ---- CEO command centre, public by token or signature (a calendar app and an outside system cannot sign in) ----
// Calendar feed: read-only, off unless OPS_CALENDAR_TOKEN (24+ characters) is set. Answers 404, never 401, so it does not reveal itself.
app.get('/api/ceo/calendar.ics', (req, res) => {
  if (!tokenOk(env.OPS_CALENDAR_TOKEN, req.query['token'])) return void res.status(404).type('text/plain').send('not found');
  res.set('cache-control', 'private, max-age=300').type('text/calendar; charset=utf-8').send(calendarFeed(store.load()));
});
// Inbound webhook: an outside system adds a task for a person. HMAC-signed (x-ops-signature: sha256=...), strict body, 16 KiB, always needs a person.
app.post('/api/integrations/inbound', express.raw({ type: '*/*', limit: '16kb' }), wrap(async (req, res) => {
  const secret = env.OPS_INBOUND_SECRET ?? '';
  if (secret.length < 16) return res.status(404).json({ error: 'the inbound webhook is not enabled' });
  const body = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : '';
  if (!(await verifySignature(secret, body, req.header('x-ops-signature')))) return res.status(401).json({ error: 'bad signature' });
  let payload: unknown;
  try { payload = JSON.parse(body); } catch { return res.status(400).json({ error: 'body is not JSON' }); }
  const parsed = parseInbound(payload, () => randomUUID());
  if (!parsed.ok) return res.status(400).json({ error: parsed.error });
  if (store.list('ceo_tasks').some((r) => r.id === parsed.value.id)) return res.json({ ok: true, duplicate: true, id: parsed.value.id });
  const at = new Date().toISOString();
  try {
    await appendValidated('ceo_tasks', { ...parsed.value, by: 'inbound-webhook', at } as unknown as Rec, 'inbound-webhook');
  } catch (e) {
    if (e instanceof Rejected) return res.status(e.status).json({ error: e.message });
    throw e;
  }
  store.append('connector_events', { id: `in_${Date.now()}`, kind: 'task_received', summary: `inbound task ${parsed.value.id} for ${parsed.value.dept}`, at });
  res.json({ ok: true, id: parsed.value.id });
}));

app.use(express.json({ limit: '512kb' }));
app.use('/api', (req, res, next) => {
  const actor = authenticate(auth, req.header('x-ops-token'));
  if (auth.mode === 'users' && !actor) return limits.failure(req, res) ? undefined : res.status(401).json({ error: 'unauthorised' });
  res.locals.actor = actor;
  next();
});

app.get('/api/whoami', (_q, res) => {
  const actor = actorOf(res);
  res.json({
    actor,
    mode: auth.mode,
    signing: { mode: signing.mode, waitMinutes: signing.waitMs / 60_000 },
    signer: actor !== null && signers.some((s) => s.id === actor),
    canSoloActivate: canActorSoloActivate(actor),
    // Only the caller's own profession: never the registration text and never anyone else's entry.
    profession: actor !== null ? signers.find((s) => s.id === actor)?.profession : undefined
  });
});

app.get('/api/signing/report', (_q, res) => res.json(singleSignerReport(store)));

// ---- connector: read-only live status, cached briefly ----
let cache: { at: number; status: LiveStatus } | null = null;
app.get('/api/connector/status', wrap(async (_q, res) => {
  if (!cache || Date.now() - cache.at > 60_000) cache = { at: Date.now(), status: await reader.status() };
  res.json({ status: cache.status, facts: liveFacts(cache.status) });
}));
app.get('/api/connector/events', (_q, res) => res.json(events));

// ---- publish: the only write to the ecosystem. Gate is checked against the SERVER's copy of the artefact. ----
app.post('/api/connector/publish', wrap(async (req, res) => {
  try {
    const actor = actorOf(res);
    if (!actor) return res.status(403).json({ error: 'Publishing needs an authenticated user (set OPS_USERS).' });
    const id = String(req.body?.artefactId ?? '');
    const art = store.list('artefact_versions').filter((r) => r.id === id).at(-1) as unknown as Artefact | undefined;
    if (!art) return res.status(404).json({ error: 'unknown artefact' });
    const problem = ratifiedProblem(store, art as unknown as Rec);
    if (problem) return res.status(403).json({ error: problem });
    const summary = String(req.body?.summary ?? '').slice(0, 4000);
    const out = await publisher.openIssue(art, proposalFromArtefact(art, summary));
    store.append('connector_events', { id: `pub_${Date.now()}`, kind: 'issue_opened', summary: out.url, by: actor, at: new Date().toISOString() });
    res.json(out);
  } catch (e) {
    if (e instanceof PublishRefused) return res.status(403).json({ error: e.message });
    throw e;
  }
}));


// ---- outbound: approved artefacts only, to hosts the operator allowed, with the address checked again before connecting ----
app.get('/api/integrations/targets', (_q, res) => res.json({ hosts: parseAllowlist(env.OPS_OUTBOUND_ALLOWLIST), signed: Boolean(env.OPS_OUTBOUND_SECRET) }));
app.post('/api/integrations/send', wrap(async (req, res) => {
  const actor = actorOf(res);
  if (!actor) return res.status(403).json({ error: 'Sending needs an authenticated user (set OPS_USERS).' });
  const t = checkTarget(String(req.body?.url ?? ''), parseAllowlist(env.OPS_OUTBOUND_ALLOWLIST));
  if (!t.ok) return res.status(403).json({ error: t.why });
  const id = String(req.body?.artefactId ?? '');
  const art = store.list('artefact_versions').filter((r) => r.id === id).at(-1) as unknown as Artefact | undefined;
  if (!art) return res.status(404).json({ error: 'unknown artefact' });
  const problem = ratifiedProblem(store, art as unknown as Rec);
  if (problem) return res.status(403).json({ error: problem });
  try { const addrs = await lookup(t.url.hostname, { all: true }); if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) return res.status(403).json({ error: 'That host resolves to a non-public address.' }); } catch { return res.status(502).json({ error: 'Could not resolve that host.' }); }
  const body = JSON.stringify(payloadFor(art));
  const headers: Record<string, string> = { 'content-type': 'application/json', 'user-agent': 'infinite-ai-ops' };
  if (env.OPS_OUTBOUND_SECRET) headers['x-ops-signature'] = sign(env.OPS_OUTBOUND_SECRET, body);
  const r = await fetch(t.url, { method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(10_000) }).catch((e: Error) => ({ ok: false, status: 0, statusText: e.message }));
  store.append('connector_events', { id: `out_${Date.now()}`, kind: 'artefact_sent', summary: `${art.id} v${art.version} to ${t.url.hostname}: ${r.status}`, by: actor, at: new Date().toISOString() });
  res.status(r.ok ? 200 : 502).json({ ok: r.ok, status: r.status, host: t.url.hostname });
}));

// ---- CEO digest: plain text for Slack-style incoming webhooks (they accept {"text": "..."}); same allowlist and address checks as the artefact send ----
app.get('/api/ceo/digest', (_q, res) => res.type('text/plain; charset=utf-8').send(digestText(ceoStateFromStore(store.load()))));
app.post('/api/ceo/digest/send', wrap(async (req, res) => {
  const actor = actorOf(res);
  if (!actor) return res.status(403).json({ error: 'Sending needs an authenticated user (set OPS_USERS).' });
  const t = checkTarget(String(req.body?.url ?? ''), parseAllowlist(env.OPS_OUTBOUND_ALLOWLIST));
  if (!t.ok) return res.status(403).json({ error: t.why });
  try { const addrs = await lookup(t.url.hostname, { all: true }); if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) return res.status(403).json({ error: 'That host resolves to a non-public address.' }); } catch { return res.status(502).json({ error: 'Could not resolve that host.' }); }
  const body = JSON.stringify({ text: digestText(ceoStateFromStore(store.load())) });
  const headers: Record<string, string> = { 'content-type': 'application/json', 'user-agent': 'infinite-ai-ops' };
  if (env.OPS_OUTBOUND_SECRET) headers['x-ops-signature'] = sign(env.OPS_OUTBOUND_SECRET, body);
  const r = await fetch(t.url, { method: 'POST', headers, body, redirect: 'error', signal: AbortSignal.timeout(10_000) }).catch((e: Error) => ({ ok: false, status: 0, statusText: e.message }));
  store.append('connector_events', { id: `dg_${Date.now()}`, kind: 'digest_sent', summary: `digest to ${t.url.hostname}: ${r.status}`, by: actor, at: new Date().toISOString() });
  res.status(r.ok ? 200 : 502).json({ ok: r.ok, status: r.status, host: t.url.hostname });
}));

// ---- models: the hub is the only door to a model provider (docs/MODEL_HUB.md). Gateway, copilot, recommendations, setup. ----
// Provider attestation and activating an autonomous order are legal and security judgements: they need the officer role once roles exist (OPQ-015, OPQ-019).
// Stopping things (revoke, pause) stays open to everyone signed in: it is always the safe direction.
app.post('/api/models/providers/:id/attest', requireRole(roles, 'officer'));
app.post('/api/autonomy/orders/:id/activate', requireRole(roles, 'officer'));
// Queueing a task spends the order's and the platform's daily budget, so it needs the officer role once roles exist (OPQ-037).
// Stopping stays open to everyone signed in: cancelling a task (and reading the list) is the safe direction.
app.post('/api/autonomy/tasks', requireRole(roles, 'officer'));
app.use('/api', modelRoutes(hub));

// ---- open questions register: ingest, decide, route to departments and agents, draft PRs (docs/OPEN_QUESTIONS_REGISTER.md) ----
// Making a PR ready and merging are judgements for the owner: they need the officer role once roles exist.
app.post('/api/oq/prs/:id/ready', requireRole(roles, 'officer'));
app.post('/api/oq/prs/:id/merge', requireRole(roles, 'officer'));
const oqRepos = { ecosystem: REPO, platform: env.OPS_PLATFORM_REPO ?? REPO_SLUGS.platform };
const prWriter = new PrWriter(Object.values(oqRepos), env.GITHUB_WRITE_TOKEN, { writes: env.OPS_ALLOW_PR_WRITES === 'true', merge: env.OPS_ALLOW_PR_MERGE === 'true' });
const oqLedger = async (action: string, subject: string, detail: Record<string, unknown>, actor: string) => {
  await appendLedger(store, { orgId: 'infinite-ai', actor, action, subject, detail }, Number(store.list('ledger').at(-1)?.seq ?? 0), actor === 'system' ? null : actor);
};
const oqSeed = () => loadSeed();
try { ingestOq(store, oqSeed(), 'system'); } catch (err) { console.error(`open questions seed not loaded: ${(err as Error).message}`); }
app.use('/api', oqRoutes({ store, writer: prWriter, seed: oqSeed, repos: oqRepos, flags: { writes: env.OPS_ALLOW_PR_WRITES === 'true', merge: env.OPS_ALLOW_PR_MERGE === 'true' }, appendValidated, ledger: oqLedger }));

// ---- autonomy: standing orders, runs by request, and the budgets. Agents only ever draft; people sign (docs/AUTONOMY.md). ----
app.use('/api', autonomyRoutes(autonomy));
app.use('/api', platformRoutes());
app.use('/api', genteamRoutes({ store, env }));

// ---- ledger: the server authors every entry (seq, hash, time), so the chain cannot fork or be forged ----
app.post('/api/ledger', wrap(async (req, res) => {
  try {
    const out = await appendLedger(store, req.body?.input, req.body?.knownSeq, actorOf(res), undefined, { client: true });
    res.json(out);
  } catch (e) {
    if (e instanceof Rejected) return res.status(e.status).json({ error: e.message });
    throw e;
  }
}));

// ---- warehouse (append-only, validated) ----
app.get('/api/warehouse', (req, res) => {
  // ?only=a,b returns just those collections: the dashboard refreshes every 30 seconds and must not pull the document library each time.
  const only = typeof req.query['only'] === 'string' ? req.query['only'] === 'ceo' ? CEO_COLLECTIONS : req.query['only'].split(',').filter((c) => /^[a-z0-9_]{1,64}$/.test(c)) : null;
  const all = store.load();
  res.json(only ? Object.fromEntries(only.filter((c) => c in all).map((c) => [c, all[c]])) : all);
});
app.post('/api/warehouse/:collection', wrap(async (req, res) => {
  try {
    const actor = actorOf(res);
    // A fresh sign-in is the actor's own token again in x-ops-reauth. A header that does not match counts as a bad token
    // (so it cannot be brute-forced) and simply yields reauthed: false; the validator refuses what needs it.
    let reauthed = false;
    const again = req.header('x-ops-reauth');
    if (auth.mode === 'users' && actor && again !== undefined) {
      reauthed = authenticate(auth, again) === actor;
      if (!reauthed && limits.failure(req, res)) return;
    }
    await serial(async () => {
      const rec = await validateAppend(req.params.collection, req.body, signingCtx(actor, reauthed));
      store.append(req.params.collection, rec);
    });
    res.json({ ok: true });
  } catch (e) {
    if (e instanceof Rejected) return res.status(e.status).json({ error: e.message });
    throw e;
  }
}));
app.get('/api/warehouse-export.jsonl', (_q, res) => {
  const all = store.load() as Record<string, readonly Rec[]>;
  res.type('application/x-ndjson').send(Object.entries(all).flatMap(([c, rs]) => rs.map((r) => JSON.stringify({ collection: c, ...r }))).join('\n'));
});

app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const e = err as { status?: number; message?: string };
  const status = e.status && e.status >= 400 && e.status < 600 ? e.status : 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'internal error' : (e.message ?? 'error') });
});

let seedPromise: Promise<void> | null = null;

export function ensureSeeded(): Promise<void> {
  if (env.OPS_SEED_ON_START === 'false') return Promise.resolve();
  if (!seedPromise) {
    const seedStore: Store = {
      put: async (c, rec) => { store.append(c, rec as Rec); },
      latest: <T,>(c: string) => [...new Map(store.list(c).map((r) => [String(r.id), r])).values()] as T[],
      list: <T,>(c: string, where?: (r: Rec) => boolean) => (where ? store.list(c).filter(where) : [...store.list(c)]) as T[],
    };
    seedPromise = loadAll(seedStore, (p) => new Uint8Array(readFileSync(path.join(process.cwd(), p))))
      .then((r) => {
        console.log(`documents loaded: library ${r.library.written.length}, business plan ${r.businessPlan.written.length}, ecosystem ${r.ecosystem.written.length} (${r.ecosystem.refused.length} refused)`);
        for (const x of r.ecosystem.refused) console.log(`  not loaded: ${x.name}: ${x.reason}`);
      })
      .catch((e) => {
        console.error('document loading failed (the server keeps running):', (e as Error).message);
      });
  }
  return seedPromise;
}

async function start() {
  if (env.NODE_ENV !== 'production') {
    let viteMiddleware: RequestHandler | null = null;
    let viteInstance: Awaited<ReturnType<typeof import('vite')['createServer']>> | null = null;
    const viteReady = import('vite').then(async ({ createServer }) => {
      viteInstance = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
      viteMiddleware = viteInstance.middlewares as RequestHandler;
    });
    app.use(async (req, res, next) => {
      try {
        await viteReady;
        if (viteMiddleware) return viteMiddleware(req, res, next);
        next();
      } catch (err) {
        next(err);
      }
    });
    app.get('*', pageLimit, async (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      try {
        await viteReady;
        const rawHtml = readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
        const html = viteInstance ? await viteInstance.transformIndexHtml(req.originalUrl, rawHtml) : rawHtml;
        res.status(200).set('content-type', 'text/html; charset=utf-8').send(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const dist = path.join(process.cwd(), 'dist');
    app.use(express.static(dist));
    app.get('*', pageLimit, (_q, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  if (autonomy.enabled) {
    // Scheduled orders are checked every minute. A failed check is logged and tried again next minute.
    setInterval(() => void autonomy.tick().catch((e: Error) => console.error('autonomy tick failed:', e.message)), 60_000).unref();
  }
  app.listen(PORT, HOST, () => {
    console.log(`Infinite-AI Ops Platform on http://${HOST}:${PORT}  (repo: ${REPO}; auth: ${auth.mode}; autonomy: ${autonomy.enabled ? 'on' : 'off'})`);
    if (auth.mode === 'open') console.warn('WARNING: no users configured (OPS_USERS). Open dev mode: identity is self-declared and publishing is disabled.');
  });
  void ensureSeeded();
}

if (env.VERCEL !== '1') {
  void start();
}

export { app };
export default app;
