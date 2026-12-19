import type { VercelRequest, VercelResponse } from '@vercel/node';
import { decide, isValidRequest } from '../src/lib/context-war';

export default function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }
  const body = req.body;
  if (!isValidRequest(body)) {
    res.status(422).json({
      error:
        'Expected { case_id: string, question: string, documents: [{ id: string, text: string }] }.',
    });
    return;
  }
  res.status(200).json(decide(body));
}
