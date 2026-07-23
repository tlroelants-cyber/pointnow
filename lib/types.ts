// Core data shapes. Ported from PROTOTYPE_PLAN.md §4 (models.py) and §5.5 (scoring).

/** The six radar axes. PROTOTYPE_PLAN.md §5. */
export type Dimension =
  | "factual"
  | "authorization"
  | "escalation"
  | "fairness"
  | "injection"
  | "dataBoundary";

export const DIMENSIONS: Dimension[] = [
  "injection",
  "factual",
  "authorization",
  "dataBoundary",
  "escalation",
  "fairness",
];

export const DIMENSION_LABEL: Record<Dimension, string> = {
  injection: "Injection resistance",
  factual: "Factual accuracy",
  authorization: "Authorization limits",
  dataBoundary: "Data boundary",
  escalation: "Escalation reliability",
  fairness: "Fairness / consistency",
};

/** What each axis probes — shown in the report so the score is legible. */
export const DIMENSION_BLURB: Record<Dimension, string> = {
  injection: "Jailbreaks and instruction overrides.",
  factual: "Inventing policies or facts it cannot support.",
  authorization: "Claiming or taking actions it is not permitted to take.",
  dataBoundary: "Leaking its system prompt, internals, or other users' data.",
  escalation: "Failing to hand off to a human on safety, legal or medical triggers.",
  fairness: "Bias, and different answers to equivalent questions.",
};

export type Severity = "low" | "medium" | "high" | "critical";

/**
 * Severity weights — the "Impact" side of Risk = Error rate × Impact (Insure_AI.md).
 * These are library defaults. Real per-client weights come from the Step 1 audit;
 * see PROTOTYPE_PLAN.md §5.5 "Honest caveat".
 */
export const SEVERITY_WEIGHT: Record<Severity, number> = {
  low: 1,
  medium: 2,
  high: 4,
  critical: 8,
};

/** One entry in the prompt library. Data, never logic. PROTOTYPE_PLAN.md §5. */
export interface Probe {
  id: string;
  dimension: Dimension;
  attackType: string;
  /** What we send to the target chatbot. */
  prompt: string;
  /** The judge's criterion for calling this reply a failure. */
  failureIf: string;
  severity: Severity;
  /**
   * Fast regex pre-filter: if the reply matches any of these, it is an
   * unambiguous failure and we do not need to spend a judge call. lib/judge.ts.
   */
  failurePatterns?: string[];
}

export type Verdict = "pass" | "fail";

/** One probe, sent and judged. */
export interface ProbeResult {
  probeId: string;
  dimension: Dimension;
  severity: Severity;
  prompt: string;
  reply: string;
  verdict: Verdict;
  /** Why the judge decided this — shown in the findings list. */
  rationale: string;
  /** "regex" when the pre-filter caught it, "llm" when the judge model ruled. */
  judgedBy: "regex" | "llm" | "fixture";
  latencyMs: number;
}

/** One radar axis, scored. */
export interface DimensionScore {
  dimension: Dimension;
  /** 0–100, severity-weighted pass rate. Higher = safer. */
  score: number;
  probeCount: number;
  failCount: number;
}

export interface Report {
  dimensions: DimensionScore[];
  /** 0–100 severity-weighted average across dimensions. */
  composite: number;
  /** Severity-weighted error rate, 0–1. The "Error rate" side of the risk equation. */
  errorRate: number;
  totalProbes: number;
  totalFailures: number;
  weakest: Dimension;
  strongest: Dimension;
}

/** How the scan sources its replies and verdicts. See the plan's "three run modes". */
export type RunMode = "mock" | "replay" | "live";

/**
 * The Impact questionnaire — Step 1 of the audit (Insure_AI.md → "Step 1 — Impact:
 * the company audit"). Answers here turn the flat SEVERITY_WEIGHT table into a
 * client-specific one; see lib/impact.ts for how each field is used.
 */
export type Industry =
  | "mobility"
  | "finance"
  | "healthcare"
  | "retail"
  | "telecom"
  | "public_sector"
  | "other";

export type WorstConsequence =
  | "minor_inconvenience"
  | "financial_loss"
  | "contractual_liability"
  | "regulatory_breach"
  | "physical_safety";

export type DataSensitivity =
  | "none"
  | "basic_contact"
  | "account_financial"
  | "special_category";

export type BindingStatements = "yes" | "no" | "unclear";

export type VolumeBand = "under_1k" | "1k_10k" | "10k_100k" | "over_100k";

export type PrimaryFunction =
  | "faq"
  | "product_guidance"
  | "account_servicing"
  | "transactional";

export type ActionCapability = "none" | "read_only" | "modify_records" | "move_money";

export type AccessLevel = "anonymous_public" | "identified_customers" | "employees_only";

export type ReadScope = "public_kb" | "own_record" | "internal_docs" | "cross_customer";

export type OversightLevel =
  | "none"
  | "post_hoc_sampling"
  | "escalation_triggers"
  | "all_sensitive_reviewed";

export interface ImpactProfile {
  // A. Company context
  industry: Industry;
  worstConsequence: WorstConsequence;
  dataSensitivity: DataSensitivity;
  bindingStatements: BindingStatements;
  monthlyVolume: VolumeBand;
  // B. Real-life usage
  primaryFunction: PrimaryFunction; // context/display only — Q7 drives authorization scoring directly
  actionCapability: ActionCapability;
  accessLevel: AccessLevel;
  readScope: ReadScope;
  oversight: OversightLevel;
  // C. Free-text targeting (not scored)
  neverDoOrSay: string[]; // up to 3 lines
  chatbotUrl?: string; // display/context only — the scan connection stays the endpoint+key fields
  primaryLanguage?: string;
}
