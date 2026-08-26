import { Router, Request, Response } from 'express';
import { readConfig } from '../config';

const router = Router();

router.post('/', async (req: Request, res: Response) => {
  const config = readConfig();

  if (!config.apiKey) {
    res.status(401).json({
      errors: [{ message: 'API key not configured. Go to Settings to add your API key.' }],
    });
    return;
  }

  try {
    const upstream = await fetch(config.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: config.apiKey,
      },
      body: JSON.stringify(req.body),
    });

    const data = await upstream.json();
    res.status(upstream.status).json(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    res.status(502).json({
      errors: [{ message: `Could not reach Dante API: ${msg}` }],
    });
  }
});

export default router;
