import { Router, type Request, type Response } from 'express';
import { getAllSandboxes, getSandbox, logSandboxEvent } from './autonomy/sandboxes';
import { getMessages, sendMessage, getHandoffs, createHandoff, reviewHandoff } from './autonomy/handoffs';
import { getAgentMemory, recordFeedback } from './autonomy/memory';
import { getCooStatus, dispatchCooCommand, getCooAssignments, assignTask } from './ai/cooAgent';

export function platformRoutes(): Router {
  const r = Router();

  r.get('/sandboxes', (_req, res) => {
    res.json({ sandboxes: getAllSandboxes() });
  });

  r.get('/sandboxes/:id', (req, res) => {
    const sbx = getSandbox(req.params.id);
    if (!sbx) return res.status(404).json({ error: 'sandbox not found' });
    res.json(sbx);
  });

  r.post('/sandboxes/:id/log', (req, res) => {
    const { level, message } = req.body;
    logSandboxEvent(req.params.id, level || 'info', message || 'Manual log');
    res.json({ ok: true });
  });

  r.get('/handoffs', (_req, res) => {
    res.json({ messages: getMessages(), handoffs: getHandoffs() });
  });

  r.post('/handoffs/messages', (req, res) => {
    const { fromAgentId, toAgentId, subject, content } = req.body;
    const m = sendMessage({ fromAgentId, toAgentId, subject, content });
    res.json(m);
  });

  r.post('/handoffs', (req, res) => {
    const { fromAgentId, toAgentId, title, description, proposedBy, artefactId } = req.body;
    const h = createHandoff({ fromAgentId, toAgentId, title, description, proposedBy, artefactId });
    res.json(h);
  });

  r.post('/handoffs/:id/review', (req, res) => {
    const { status, reviewer, note } = req.body;
    const h = reviewHandoff(req.params.id, status, reviewer || 'Founder', note);
    if (!h) return res.status(404).json({ error: 'handoff not found' });
    res.json(h);
  });

  r.get('/agents/:id/memory', (req, res) => {
    res.json(getAgentMemory(req.params.id));
  });

  r.post('/agents/:id/memory', (req, res) => {
    const { eventType, feedbackNotes, actor, artefactId } = req.body;
    const entry = recordFeedback(req.params.id, eventType || 'APPROVAL', feedbackNotes || 'No notes', actor || 'Founder', artefactId);
    res.json(entry);
  });

  r.get('/coo/status', (_req, res) => {
    res.json(getCooStatus());
  });

  r.get('/coo/assignments', (_req, res) => {
    res.json({ assignments: getCooAssignments() });
  });

  r.post('/coo/assign', (req, res) => {
    const { assignee, title, details } = req.body;
    const task = assignTask(assignee || 'OPS-EXEC-01', title || 'Untitled Task', details || 'No details provided');
    res.json(task);
  });

  r.post('/coo/dispatch', (req, res) => {
    const { command } = req.body;
    res.json(dispatchCooCommand(command || 'status check'));
  });

  return r;
}
