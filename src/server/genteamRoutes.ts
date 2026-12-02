import { Router } from 'express';
import { DEPARTMENTS } from '../departments';
import type { Rec } from '../core/warehouse';
import { checkInput } from '../core/guardrails/engine';
import type { LedgerStore } from './ledgerService';
import { appendLedger } from './ledgerService';

export interface GenTeamRouteDeps {
  store: LedgerStore;
  env: Record<string, string | undefined>;
}

const VALID_GENSPARK_HOSTS = new Set(['www.genspark.ai', 'genspark.ai', 'app.genspark.ai']);

function validateWorkspaceUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const s = raw.trim();
  if (!s) return { ok: false, error: 'Enter your Genspark workspace URL.' };
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return { ok: false, error: 'Workspace URL must be a valid https:// address.' };
  }
  if (u.protocol !== 'https:') return { ok: false, error: 'Workspace URL must use https://.' };
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.startsWith('127.') || host.startsWith('10.') || host.startsWith('192.168.') || host === '169.254.169.254') {
    return { ok: false, error: 'Workspace host must be a public Genspark address.' };
  }
  if (!VALID_GENSPARK_HOSTS.has(host) && !host.endsWith('.genspark.ai')) {
    return { ok: false, error: 'Host must belong to genspark.ai.' };
  }
  return { ok: true, url: u.toString() };
}

export function genteamRoutes({ store, env }: GenTeamRouteDeps): Router {
  const r = Router();

  const savedConfig = () => {
    const list = store.list('integration_settings').filter((x) => x.id === 'genteam_workspace');
    return (list.at(-1) as Record<string, unknown> | undefined) ?? null;
  };

  r.get('/genteam/status', (_req, res) => {
    const cfg = savedConfig();
    const apiKeyConfigured = Boolean(env.GENSPARK_API_KEY?.trim());
    const workspaceUrl = String(cfg?.workspaceUrl ?? env.GENSPARK_WORKSPACE_URL ?? 'https://www.genspark.ai');
    res.json({
      ok: true,
      apiKeyConfigured,
      mode: apiKeyConfigured ? 'connected' : 'sandbox-bridge',
      workspaceUrl,
      workspaceLabel: String(cfg?.workspaceLabel ?? 'Infinite-AI GenTeam Workspace'),
      updatedAt: cfg?.at ?? null,
    });
  });

  r.post('/genteam/workspace', async (req, res, next) => {
    try {
      const actor = (res.locals.actor as string | null) ?? 'operator';
      const checked = validateWorkspaceUrl(String(req.body?.workspaceUrl ?? ''));
      if (!checked.ok) return res.status(400).json({ error: checked.error });
      const label = String(req.body?.workspaceLabel ?? 'Infinite-AI GenTeam Workspace').trim().slice(0, 80);
      const v = checkInput(label, ['user-input']);
      if (!v.ok) return res.status(400).json({ error: 'Workspace label rejected by guardrails.' });

      const at = new Date().toISOString();
      store.append('integration_settings', {
        id: 'genteam_workspace',
        workspaceUrl: checked.url,
        workspaceLabel: v.clean.text,
        by: actor,
        at,
      } as unknown as Rec);
      store.append('connector_events', {
        id: `gt_${Date.now()}`,
        kind: 'genteam_workspace_updated',
        summary: `GenTeam workspace bound to ${checked.url}`,
        by: actor,
        at,
      } as unknown as Rec);
      const last = store.list('ledger').at(-1);
      await appendLedger(store, { orgId: 'infinite-ai', actor, action: 'genteam.workspace.configured', subject: 'genteam_workspace', detail: { workspaceUrl: checked.url } }, Number(last?.seq ?? 0), null);
      res.json({ ok: true, workspaceUrl: checked.url, workspaceLabel: v.clean.text, at });
    } catch (e) {
      next(e);
    }
  });

  r.post('/genteam/run-department', async (req, res, next) => {
    try {
      const actor = (res.locals.actor as string | null) ?? 'operator';
      const deptId = String(req.body?.deptId ?? '');
      const dept = DEPARTMENTS.find((d) => d.id === deptId);
      if (!dept) return res.status(400).json({ error: 'Unknown department.' });
      const objective = String(req.body?.objective ?? '').trim().slice(0, 2000);
      const verdict = checkInput(objective || `Run ${dept.name}`, ['user-input']);
      if (!verdict.ok) return res.status(422).json({ error: 'Objective contains restricted PII or unsafe instructions.' });

      const podName = String(req.body?.podName ?? 'GenTeam Pod').slice(0, 80);
      const at = new Date().toISOString();
      store.append('connector_events', {
        id: `gtr_${Date.now()}`,
        kind: 'genteam_department_run',
        summary: `${podName} executed ${dept.name} workflow`,
        by: actor,
        at,
      } as unknown as Rec);
      const last = store.list('ledger').at(-1);
      await appendLedger(store, {
        orgId: 'infinite-ai',
        actor,
        action: 'genteam.department.run',
        subject: dept.id,
        detail: { podName, agents: dept.agents.length },
      }, Number(last?.seq ?? 0), null);

      res.json({
        ok: true,
        deptId: dept.id,
        deptName: dept.name,
        podName,
        mode: env.GENSPARK_API_KEY?.trim() ? 'connected' : 'sandbox-bridge',
        at,
      });
    } catch (e) {
      next(e);
    }
  });

  return r;
}
