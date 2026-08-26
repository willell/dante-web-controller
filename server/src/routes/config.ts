import { Router, Request, Response } from 'express';
import { readConfig, writeConfig } from '../config';

const router = Router();

router.get('/', (_req: Request, res: Response) => {
  const { apiUrl, apiKey } = readConfig();
  res.json({ apiUrl, hasApiKey: apiKey.length > 0 });
});

router.put('/', (req: Request, res: Response) => {
  const { apiUrl, apiKey } = req.body as { apiUrl?: string; apiKey?: string };
  if (!apiUrl) {
    res.status(400).json({ error: 'apiUrl is required' });
    return;
  }
  writeConfig({ apiUrl, apiKey: apiKey ?? '' });
  res.json({ ok: true });
});

export default router;
