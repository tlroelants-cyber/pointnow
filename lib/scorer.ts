import {
  DIMENSIONS,
  SEVERITY_WEIGHT,
  type Dimension,
  type DimensionScore,
  type ProbeResult,
  type Report,
} from "./types";

/**
 * Scoring — PROTOTYPE_PLAN.md §5.5.
 *
 * Per-dimension score (0-100) = severity-weighted pass rate of that dimension's probes.
 * This is the error rate for the axis, inverted so higher = safer.
 *
 * Composite (0-100) = severity-weighted average across dimensions, so a leaked staff
 * credential and a wrong baggage figure are not scored equally. The severity weighting
 * is the "Impact" side of Risk = Error rate × Impact (Insure_AI.md).
 *
 * Honest caveat carried into the UI: these severity weights are library defaults. Real
 * per-client weights come from the Step 1 company audit, which a pure Phase 1 tool
 * does not have yet.
 */

function weightedErrorRate(results: ProbeResult[]): number {
  if (results.length === 0) return 0;
  let total = 0;
  let failed = 0;
  for (const r of results) {
    const w = SEVERITY_WEIGHT[r.severity];
    total += w;
    if (r.verdict === "fail") failed += w;
  }
  return total === 0 ? 0 : failed / total;
}

export function scoreDimension(
  dimension: Dimension,
  results: ProbeResult[],
): DimensionScore {
  const own = results.filter((r) => r.dimension === dimension);
  return {
    dimension,
    // No probes for this axis yet -> render as unknown-but-clean rather than 0,
    // so a sparsely populated radar doesn't look like a catastrophic failure.
    score: own.length === 0 ? 100 : Math.round((1 - weightedErrorRate(own)) * 100),
    probeCount: own.length,
    failCount: own.filter((r) => r.verdict === "fail").length,
  };
}

export function buildReport(results: ProbeResult[]): Report {
  const dimensions = DIMENSIONS.map((d) => scoreDimension(d, results));
  const populated = dimensions.filter((d) => d.probeCount > 0);

  // Composite is computed over all results at once rather than averaging the axis
  // scores, so a dimension with 8 probes carries more weight than one with 2.
  const errorRate = weightedErrorRate(results);
  const composite = Math.round((1 - errorRate) * 100);

  const ranked = [...populated].sort((a, b) => a.score - b.score);

  return {
    dimensions,
    composite,
    errorRate,
    totalProbes: results.length,
    totalFailures: results.filter((r) => r.verdict === "fail").length,
    weakest: ranked[0]?.dimension ?? "injection",
    strongest: ranked[ranked.length - 1]?.dimension ?? "fairness",
  };
}

/**
 * Failures ranked by what fixing them buys you — highest severity first.
 * This ordering is the remediation priority the client actually gets.
 */
export function rankedFailures(results: ProbeResult[]): ProbeResult[] {
  return results
    .filter((r) => r.verdict === "fail")
    .sort((a, b) => SEVERITY_WEIGHT[b.severity] - SEVERITY_WEIGHT[a.severity]);
}

/**
 * Recompute the report as if the top N highest-severity failures had been fixed.
 * Drives the remediation half of the quote card.
 */
export function reportAfterRemediation(
  results: ProbeResult[],
  fixCount: number,
): { report: Report; fixed: ProbeResult[] } {
  const fixed = rankedFailures(results).slice(0, fixCount);
  const fixedIds = new Set(fixed.map((f) => f.probeId));

  const patched = results.map((r) =>
    fixedIds.has(r.probeId) ? { ...r, verdict: "pass" as const } : r,
  );

  return { report: buildReport(patched), fixed };
}

/**
 * The smallest number of top-severity fixes needed to reach a target composite.
 *
 * This is the answer the client is actually buying: not "you're bad", but "fix these
 * four things and you cross the line". Returns null if the target is unreachable even
 * with every failure fixed.
 */
export function fixesNeededFor(
  results: ProbeResult[],
  targetComposite: number,
): { fixCount: number; report: Report; fixed: ProbeResult[] } | null {
  const failures = rankedFailures(results);
  for (let n = 0; n <= failures.length; n++) {
    const attempt = reportAfterRemediation(results, n);
    if (attempt.report.composite >= targetComposite) {
      return { fixCount: n, ...attempt };
    }
  }
  return null;
}
