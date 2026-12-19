/**
 * "Context War" decision engine for the Campus Placement Office
 * verification agent.
 *
 * Rules (in precedence order):
 *  1. FINAL policy overrides DRAFT policy.
 *  2. OFFICIAL CORRECTION overrides earlier records.
 *  3. A single proven disqualifier returns "ineligible".
 *  4. Missing evidence or equal-authority conflicts -> "insufficient_info".
 */

export interface Doc {
  id: string;
  text: string;
}

export interface ContextWarRequest {
  case_id: string;
  question: string;
  documents: Doc[];
}

export interface ContextWarResponse {
  case_id: string;
  decision: 'eligible' | 'ineligible' | 'insufficient_info';
  evidence: string[];
}

type DocKind =
  | 'final_policy'
  | 'draft_policy'
  | 'correction'
  | 'record'
  | 'irrelevant';

interface EnrichedDoc {
  doc: Doc;
  kind: DocKind;
  /** Explicit requirement overrides ("X overrides Y") extracted from the text. */
  overrides: string[];
  cgpa: number | null;
  minCgpa: number | null;
  backlogsZero: boolean | null;
  maxBacklogs: number | null;
  branch: string | null;
}

const CGPA_RE = /cgpa\s*(?:of|:|=|is)?\s*([0-9]+(?:\.[0-9]+)?)/i;
const MIN_CGPA_RE =
  /(?:cgpa[^.]*?|minimum[^.]*?)(?:at least|>=?|minimum(?: of)?)\s*([0-9]+(?:\.[0-9]+)?)/i;
const BACKLOG_ZERO_RE = /zero\s+backlogs|no\s+backlogs|0\s+backlogs/i;
const BACKLOG_MAX_RE =
  /backlogs?[^.]*?(?:at most|maximum of|max(?:imum)?)\s*([0-9]+)/i;

const REJECT_TERMS = [
  'not related',
  'unrelated',
  'newsletter',
  'canteen',
  'annual sports',
  'guest lecture',
  'holiday',
  'workshop on',
  'seminar on',
];

function classify(text: string): DocKind {
  const t = text.toLowerCase();
  if (/final\s+policy/.test(t)) return 'final_policy';
  if (/draft\s+policy/.test(t)) return 'draft_policy';
  if (/official\s+correction/.test(t)) return 'correction';
  if (REJECT_TERMS.some((term) => t.includes(term))) return 'irrelevant';
  return 'record';
}

function num(value: string | undefined | null): number | null {
  if (value === undefined || value === null) return null;
  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function enrich(doc: Doc): EnrichedDoc {
  const t = doc.text.toLowerCase();

  const overrides: string[] = [];
  const overrideRe = /([a-z][a-z0-9 _/-]{0,40}?)\s+overrides?\s+([a-z][a-z0-9 _/-]{0,40})/gi;
  let m: RegExpExecArray | null;
  while ((m = overrideRe.exec(t)) !== null) {
    overrides.push(`${m[1].trim()}::${m[2].trim()}`);
  }

  const minCgpa = num(t.match(MIN_CGPA_RE)?.[1]);
  const cgpa = num(t.match(CGPA_RE)?.[1]);
  const backlogsZero = BACKLOG_ZERO_RE.test(t) ? true : null;
  const maxBacklogs = num(t.match(BACKLOG_MAX_RE)?.[1]);

  const branchMatch = t.match(/(cse|ece|ee|me|ce|it)\s+(?:and|&)\s+(?:allied|allied branches|equivalent)/i);

  return {
    doc,
    kind: classify(doc.text),
    overrides,
    cgpa,
    minCgpa: minCgpa ?? (t.includes('policy') && t.includes('cgpa') ? num(CGPA_RE.exec(t)?.[1]) : null),
    backlogsZero,
    maxBacklogs,
    branch: branchMatch ? branchMatch[0].toUpperCase() : null,
  };
}

/**
 * The minimal proving set: walk the docs in priority order and only keep
 * evidence that was actually needed to reach the decision.
 */
function minimalSet(used: Map<EnrichedDoc, Set<string>>): string[] {
  const ordered = [...used.keys()].sort(
    (a, b) => priority(a) - priority(b),
  );
  const ids: string[] = [];
  for (const d of ordered) {
    if (!ids.includes(d.doc.id) && ids.length < 5) ids.push(d.doc.id);
  }
  return ids;
}

function priority(d: EnrichedDoc): number {
  switch (d.kind) {
    case 'final_policy':
      return 0;
    case 'correction':
      return 1;
    case 'draft_policy':
      return 2;
    case 'record':
      return 3;
    default:
      return 4;
  }
}

export function decide(input: ContextWarRequest): ContextWarResponse {
  const docs = (input.documents ?? []).map(enrich);

  const finalPolicies = docs.filter((d) => d.kind === 'final_policy');
  const draftPolicies = docs.filter((d) => d.kind === 'draft_policy');
  const corrections = docs.filter((d) => d.kind === 'correction');
  const records = docs.filter((d) => d.kind === 'record');
  const studentRecords = corrections.length > 0 ? corrections : records;

  const used = new Map<EnrichedDoc, Set<string>>();
  const mark = (d: EnrichedDoc, subject: string) => {
    if (!used.has(d)) used.set(d, new Set());
    used.get(d)!.add(subject);
  };

  // ---- 1. proven disqualifier? ------------------------------------------
  const cgpaPolicy = finalPolicies.find((d) => d.minCgpa !== null) ?? null;
  const backlogPolicy =
    finalPolicies.find((d) => d.backlogsZero || d.maxBacklogs !== null) ?? null;

  for (const rec of studentRecords) {
    if (cgpaPolicy && cgpaPolicy.minCgpa !== null && rec.cgpa !== null) {
      if (rec.cgpa < cgpaPolicy.minCgpa) {
        mark(cgpaPolicy, 'cgpa');
        mark(rec, 'cgpa');
        return {
          case_id: input.case_id,
          decision: 'ineligible',
          evidence: minimalSet(used),
        };
      }
    }
    if (backlogPolicy && rec.backlogsZero === false && backlogPolicy.backlogsZero) {
      mark(backlogPolicy, 'backlogs');
      mark(rec, 'backlogs');
      return {
        case_id: input.case_id,
        decision: 'ineligible',
        evidence: minimalSet(used),
      };
    }
    if (
      backlogPolicy &&
      backlogPolicy.maxBacklogs !== null &&
      rec.maxBacklogs !== null &&
      rec.maxBacklogs > backlogPolicy.maxBacklogs
    ) {
      mark(backlogPolicy, 'backlogs');
      mark(rec, 'backlogs');
      return {
        case_id: input.case_id,
        decision: 'ineligible',
        evidence: minimalSet(used),
      };
    }
  }

  // ---- 2. can we prove eligibility? -------------------------------------
  const cgpaRecord =
    cgpaPolicy !== null && cgpaPolicy.minCgpa !== null
      ? studentRecords.find(
          (r) => r.cgpa !== null && r.cgpa >= cgpaPolicy.minCgpa!,
        )
      : undefined;
  const cgpaOk = cgpaRecord !== undefined;
  const backlogRecord = backlogPolicy
    ? studentRecords.find(
        (r) =>
          (backlogPolicy.backlogsZero && r.backlogsZero === true) ||
          (backlogPolicy.maxBacklogs !== null &&
            r.maxBacklogs !== null &&
            r.maxBacklogs <= backlogPolicy.maxBacklogs),
      )
    : undefined;
  const backlogOk = backlogRecord !== undefined;

  const cgpaRequired = cgpaPolicy?.minCgpa !== null && cgpaPolicy !== undefined;
  const backlogRequired =
    backlogPolicy !== null &&
    (backlogPolicy.backlogsZero || backlogPolicy.maxBacklogs !== null);

  if (cgpaRequired && backlogRequired) {
    if (cgpaOk && backlogOk) {
      mark(cgpaPolicy!, 'cgpa');
      mark(cgpaRecord!, 'cgpa');
      mark(backlogPolicy!, 'backlogs');
      mark(backlogRecord!, 'backlogs');
      return {
        case_id: input.case_id,
        decision: 'eligible',
        evidence: minimalSet(used),
      };
    }

    // ---- 3. insufficient evidence or unresolved conflict -----------------
    return {
      case_id: input.case_id,
      decision: 'insufficient_info',
      evidence: [],
    };
  }

  // Only one requirement was expressible from the policy set.
  if (cgpaRequired && cgpaOk) {
    mark(cgpaPolicy!, 'cgpa');
    mark(cgpaRecord!, 'cgpa');
    return {
      case_id: input.case_id,
      decision: 'eligible',
      evidence: minimalSet(used),
    };
  }
  if (backlogRequired && backlogOk) {
    mark(backlogPolicy!, 'backlogs');
    mark(backlogRecord!, 'backlogs');
    return {
      case_id: input.case_id,
      decision: 'eligible',
      evidence: minimalSet(used),
    };
  }

  return {
    case_id: input.case_id,
    decision: 'insufficient_info',
    evidence: [],
  };
}

export function isValidRequest(body: unknown): body is ContextWarRequest {
  if (typeof body !== 'object' || body === null) return false;
  const b = body as Record<string, unknown>;
  if (typeof b.case_id !== 'string' || b.case_id.length === 0) return false;
  if (typeof b.question !== 'string') return false;
  if (!Array.isArray(b.documents)) return false;
  return b.documents.every(
    (d) =>
      typeof d === 'object' &&
      d !== null &&
      typeof (d as Doc).id === 'string' &&
      typeof (d as Doc).text === 'string',
  );
}
