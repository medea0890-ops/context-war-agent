# Project memory

## Product intent & audience

- "Context War" — a Campus Placement Office eligibility verification agent. Audience: placement office staff testing/appealing eligibility decisions.
- Backend: `POST /api/context-war` accepting `{ case_id, question, documents }` (each doc: `id`, `text`), returning strict `{ case_id, decision, evidence }`.
- Decision logic: FINAL policy overrides DRAFT; OFFICIAL CORRECTION overrides earlier records; single proven disqualifier → `ineligible`; missing evidence or equal-authority conflicts → `insufficient_info`. Evidence must be the smallest proving set of 1–5 distinct valid doc IDs, only documents actually used (no fallback padding).
- Canonical demo case: Nexa/Asha — D1 final policy (CGPA ≥ 7.0, zero backlogs), D2 draft (7.5), D3 Asha 7.2 CGPA, D4 unrelated newsletter, D5 Asha zero backlogs. Expected: `eligible`, evidence `D1, D3, D5`.

## Brand personality & voice

- Precise, rule-driven, audit-style tooling tone — deterministic and transparent about why a decision was reached.

## Visual design & UX direction

- Dark-mode tester page; color-coded decision badges (green=eligible, red=ineligible, amber=insufficient_info).
- Components: pre-filled JSON textarea, "Run Verification" button, result panel with badge + evidence document chips + raw JSON response, "Reset demo" button.
- When the engine runs in-browser (static hosting fallback), a small note under the result indicates offline computation.

## Decisions, constraints & rationale

- **Deployment architecture (resolved):** the Vite dev-server middleware approach broke on static production hosting (.bolt.host) — "Could not reach the verification service" error. Fixed by:
  - Moving the verification engine into a single shared pure-TS module used by both the UI and the endpoint (single source of truth, no duplicated logic).
  - Adding a real serverless endpoint at `api/context-war.ts` (Vercel-style handler, `@vercel/node` as dev dependency for types; same handler wireable for Netlify) so genuine production deployments get a live API.
  - Client-side fallback: UI tries the endpoint first; if unreachable, runs the identical engine in-browser instead of erroring.
- Minimal-evidence algorithm: mark docs actually used in reasoning, keep both policy and student record entries, never pad with irrelevant docs.
- Node 22 native type stripping used for running tests directly; tsx not installed. Test scripts point at the shared engine module path; `api` included in typecheck scope.
- Typecheck, production build, and integration tests (failing student, conflicting records, malformed requests) verified clean after restructure.

## Open questions & assumptions

- Live UI not click-tested post-fix; user should confirm "Run Verification" works on the published site with zero network errors.
- Assuming only the Nexa/Asha case shape matters for now; other case structures untested beyond the four test scenarios.