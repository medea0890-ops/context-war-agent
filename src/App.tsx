import { useState } from 'react';
import { Play, FileJson, ShieldCheck, AlertTriangle, HelpCircle, Loader2, RotateCcw } from 'lucide-react';
import { decide, isValidRequest, type ContextWarRequest, type ContextWarResponse } from './lib/context-war';
import DEMO_CASE from './demoCase';

interface ErrorResponse {
  error: string;
}

const DECISION_META = {
  eligible: {
    label: 'ELIGIBLE',
    icon: ShieldCheck,
    badge: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/40',
    dot: 'bg-emerald-400',
  },
  ineligible: {
    label: 'INELIGIBLE',
    icon: AlertTriangle,
    badge: 'bg-rose-500/15 text-rose-300 ring-rose-500/40',
    dot: 'bg-rose-400',
  },
  insufficient_info: {
    label: 'INSUFFICIENT INFO',
    icon: HelpCircle,
    badge: 'bg-amber-500/15 text-amber-300 ring-amber-500/40',
    dot: 'bg-amber-400',
  },
} as const;

export default function App() {
  const [input, setInput] = useState(JSON.stringify(DEMO_CASE, null, 2));
  const [result, setResult] = useState<ContextWarResponse | null>(null);
  const [rawResponse, setRawResponse] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);

  const run = async () => {
    setLoading(true);
    setError(null);
    setResult(null);
    setRawResponse('');
    try {
      let parsed: unknown;
      try {
        parsed = JSON.parse(input);
      } catch {
        setError('The request is not valid JSON. Fix the syntax and try again.');
        return;
      }
      if (!isValidRequest(parsed)) {
        setError(
          'Expected { case_id: string, question: string, documents: [{ id: string, text: string }] }.',
        );
        return;
      }
      const request = parsed as ContextWarRequest;

      try {
        const res = await fetch('/api/context-war', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: input,
        });
        const data = (await res.json()) as ContextWarResponse | ErrorResponse;
        if (!res.ok || 'error' in data) {
          setError(
            'error' in data
              ? data.error
              : `Request failed with status ${res.status}.`,
          );
          return;
        }
        if (
          typeof data.case_id !== 'string' ||
          !['eligible', 'ineligible', 'insufficient_info'].includes(data.decision) ||
          !Array.isArray(data.evidence)
        ) {
          setError('The server returned an unexpected response shape.');
          return;
        }
        setOffline(false);
        setResult(data);
        setRawResponse(JSON.stringify(data, null, 2));
        return;
      } catch {
        // Static hosting has no serverless endpoint: run the identical
        // engine in the browser so the tester still works.
      }

      setOffline(true);
      const localResult = decide(request);
      setResult(localResult);
      setRawResponse(JSON.stringify(localResult, null, 2));
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setInput(JSON.stringify(DEMO_CASE, null, 2));
    setResult(null);
    setRawResponse('');
    setError(null);
  };

  const meta = result ? DECISION_META[result.decision] : null;

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 antialiased">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.08),transparent_60%)]" />
      <div className="relative mx-auto max-w-6xl px-6 py-12">
        <header className="mb-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-500/40">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Context War</h1>
              <p className="text-sm text-neutral-400">
                Campus Placement Office · Verification Agent
              </p>
            </div>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-medium text-neutral-300">
                <FileJson className="h-4 w-4 text-neutral-500" />
                Request Body
              </h2>
              <button
                onClick={reset}
                className="flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-neutral-400 transition hover:bg-neutral-800 hover:text-neutral-200"
              >
                <RotateCcw className="h-3 w-3" />
                Reset demo
              </button>
            </div>
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              spellCheck={false}
              className="h-[420px] w-full resize-none rounded-lg border border-neutral-800 bg-neutral-950 p-4 font-mono text-xs leading-relaxed text-neutral-200 outline-none transition focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/30"
            />
            <button
              onClick={run}
              disabled={loading}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-neutral-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4" />
              )}
              {loading ? 'Verifying…' : 'Run Verification'}
            </button>
          </section>

          <section className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-5">
            <h2 className="mb-4 text-sm font-medium text-neutral-300">Response</h2>
            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
                {error}
              </div>
            )}
            {!error && !result && !loading && (
              <div className="flex h-[420px] items-center justify-center rounded-lg border border-dashed border-neutral-800 text-sm text-neutral-600">
                Run a verification to see the result
              </div>
            )}
            {meta && result && (
              <div className="space-y-4">
                <div
                  className={`flex items-center gap-3 rounded-lg p-4 ring-1 ${meta.badge}`}
                >
                  <meta.icon className="h-6 w-6 shrink-0" />
                  <div>
                    <p className="text-lg font-semibold tracking-tight">
                      {meta.label}
                    </p>
                    <p className="text-xs opacity-80">{result.case_id}</p>
                  </div>
                </div>
                <div className="rounded-lg border border-neutral-800 bg-neutral-950 p-4">
                  <p className="mb-2 text-xs font-medium uppercase tracking-wider text-neutral-500">
                    Minimal Proving Set ({result.evidence.length} document
                    {result.evidence.length === 1 ? '' : 's'})
                  </p>
                  {result.evidence.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {result.evidence.map((id) => (
                        <span
                          key={id}
                          className="rounded-md bg-neutral-800 px-2.5 py-1 font-mono text-xs text-neutral-200 ring-1 ring-neutral-700"
                        >
                          {id}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-neutral-500">
                      No evidence could prove this decision.
                    </p>
                  )}
                </div>
                <pre className="max-h-64 overflow-auto rounded-lg border border-neutral-800 bg-neutral-950 p-4 font-mono text-xs leading-relaxed text-neutral-300">
                  {rawResponse}
                </pre>
                {offline && (
                  <p className="text-xs text-neutral-500">
                    Computed in-browser (the live endpoint is not deployed on
                    this static host; the identical engine runs at
                    POST /api/context-war when deployed to Vercel/Netlify).
                  </p>
                )}
              </div>
            )}
          </section>
        </div>

        <footer className="mt-10 flex items-center gap-2 text-xs text-neutral-600">
          <span className={`h-1.5 w-1.5 rounded-full ${meta ? meta.dot : 'bg-neutral-700'}`} />
          POST /api/context-war · FINAL overrides DRAFT · OFFICIAL CORRECTION overrides earlier records
        </footer>
      </div>
    </div>
  );
}
