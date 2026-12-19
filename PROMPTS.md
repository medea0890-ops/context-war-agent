Build a full-stack web app with a public backend API endpoint at POST /api/context-war for a Campus Placement Office verification agent ("Context War").
API Spec (POST /api/context-war):
Input JSON: { case_id, question, documents } (each doc has id and text).
Decide eligibility using these strict rules:
FINAL policy overrides DRAFT policy.
OFFICIAL CORRECTION overrides earlier records.
A single proven disqualifier returns "ineligible".
Missing evidence or equal-authority conflicts return "insufficient_info".
Return ONLY the smallest minimal proving set of 1 to 5 distinct valid document IDs from the input.
Return strict JSON: { case_id, decision, evidence }.
Frontend UI:
Clean dark-mode tester page with a JSON textarea pre-filled with the Nexa/Asha demo case (D1 final policy CGPA >= 7.0 & zero backlogs, D2 draft 7.5, D3 Asha 7.2 CGPA, D4 unrelated newsletter, D5 Asha zero backlogs).
Add a "Run Verification" button that calls POST /api/context-war and displays the formatted JSON response.   

When published to .bolt.host, the UI shows "Could not reach the verification service. Try again." because the Vite dev-server plugin does not run on a static production build.
Please fix this so it works on the published production site:
Move the verification logic into a shared client-callable TypeScript module (or deploy it as a real serverless/Edge Function endpoint that works in production) and use it directly as the live engine when POST /api/context-war is unreachable in the static bundle.
Also keep the clean API handler file (api/context-war.ts or Edge Function) so the repo has a real POST /api/context-war endpoint for Vercel/Netlify/serverless deployment.
Rebuild and re-verify that clicking "Run Verification" works in production with zero network errors.                                                                                                                                                                       
