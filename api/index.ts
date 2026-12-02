import type { Request, Response } from 'express';
import app, { ensureSeeded } from '../server';

export default async function handler(req: Request, res: Response): Promise<void> {
  await ensureSeeded();
  if (res.writableEnded) return;
  await new Promise<void>((resolve, reject) => {
    const done = () => {
      res.off('finish', done);
      res.off('close', done);
      res.off('error', fail);
      resolve();
    };
    const fail = (err: Error) => {
      res.off('finish', done);
      res.off('close', done);
      res.off('error', fail);
      reject(err);
    };
    res.once('finish', done);
    res.once('close', done);
    res.once('error', fail);
    app(req, res);
    if (res.writableEnded) done();
  });
}
