import http from 'node:http';
import { decide, isValidRequest } from '../src/lib/context-war.ts';

const server = http.createServer((req, res) => {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Method not allowed' }));
    return;
  }
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    const raw = Buffer.concat(chunks).toString('utf8');
    const body = JSON.parse(raw);
    if (!isValidRequest(body)) {
      res.statusCode = 422;
      res.end(JSON.stringify({ error: 'bad shape' }));
      return;
    }
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(decide(body)));
  });
});

server.listen(4599, async () => {
  const demo = {
    case_id: 'NEXA-2026-0447',
    question: 'Is Asha eligible for the Nexa campus placement drive?',
    documents: [
      { id: 'D1', text: 'FINAL POLICY: Candidates must have a CGPA of at least 7.0 and zero backlogs to be eligible.' },
      { id: 'D2', text: 'DRAFT POLICY: Candidates must have a CGPA of at least 7.5 and zero backlogs to be eligible.' },
      { id: 'D3', text: 'Asha has a CGPA of 7.2.' },
      { id: 'D4', text: 'Annual sports meet newsletter: the canteen will stay open late.' },
      { id: 'D5', text: 'Asha has zero backlogs.' },
    ],
  };

const results = [];

const check = (label, payload, expect) =>
    fetch('http://127.0.0.1:4599/api/context-war', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then((r) => r.json()).then((out) => {
      const pass = JSON.stringify(out) === JSON.stringify(expect);
      results.push(pass);
      console.log(pass ? 'PASS' : 'FAIL', label, JSON.stringify(out));
    });

  await check('demo case', demo, {
    case_id: 'NEXA-2026-0447',
    decision: 'eligible',
    evidence: ['D1', 'D3', 'D5'],
  });
  await check('malformed body', { case_id: 1 }, { error: 'bad shape' });
  await check('conflict', {
    case_id: 'X',
    question: 'q',
    documents: [
      { id: 'P1', text: 'FINAL POLICY: CGPA of at least 7.0 and zero backlogs.' },
      { id: 'R1', text: 'Zoe has a CGPA of 7.4.' },
      { id: 'R2', text: 'Zoe has two backlogs.' },
    ],
  }, { case_id: 'X', decision: 'insufficient_info', evidence: [] });

  server.close();
  process.exit(results.every(Boolean) ? 0 : 1);
});
