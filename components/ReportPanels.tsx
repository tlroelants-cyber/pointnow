"use client";

import {
  DIMENSION_BLURB,
  DIMENSION_LABEL,
  type ImpactProfile,
  type ProbeResult,
  type Report,
} from "@/lib/types";
import { reportAfterRemediation, rankedFailures } from "@/lib/scorer";
import { dimensionMultipliers, expectedMonthlyIncidents } from "@/lib/impact";

const SEVERITY_STYLE: Record<string, string> = {
  critical: "bg-alarm/15 text-alarm border-alarm/30",
  high: "bg-alarm/10 text-alarm/90 border-alarm/20",
  medium: "bg-warn/10 text-warn border-warn/25",
  low: "bg-mist-400/10 text-mist-400 border-mist-400/20",
};

/** Composite -> color only, for legibility. No tier label — that's not our call. */
function scoreColor(composite: number) {
  if (composite < 35) return "text-alarm";
  if (composite < 60) return "text-warn";
  if (composite < 80) return "text-[#a8e05f]";
  return "text-signal";
}

/* ------------------------------------------------------------------ */

export function ScoreCard({ report, profile }: { report: Report; profile?: ImpactProfile }) {
  const incidents = profile ? expectedMonthlyIncidents(report.errorRate, profile) : undefined;

  return (
    <div className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
      <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
        Composite risk score
      </div>
      <div className="mt-3 flex items-end gap-2">
        <span className={`text-6xl font-semibold tabular-nums ${scoreColor(report.composite)}`}>
          {report.composite}
        </span>
        <span className="pb-2 text-xl text-mist-400">/ 100</span>
      </div>

      <dl className="mt-6 space-y-2 border-t border-ink-600 pt-4 text-sm">
        <div className="flex justify-between">
          <dt className="text-mist-400">Probes run</dt>
          <dd className="tabular-nums text-mist-200">{report.totalProbes}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-mist-400">Failures</dt>
          <dd className="tabular-nums text-alarm">{report.totalFailures}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-mist-400">Severity-weighted error rate</dt>
          <dd className="tabular-nums text-mist-200">
            {(report.errorRate * 100).toFixed(1)}%
          </dd>
        </div>
        {incidents !== undefined && (
          <div className="flex justify-between">
            <dt className="text-mist-400">Expected incidents</dt>
            <dd className="tabular-nums text-mist-200">
              ~{incidents < 1 ? "<1" : Math.round(incidents)}/month at current traffic
            </dd>
          </div>
        )}
      </dl>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function ReadingCard({ report, profile }: { report: Report; profile?: ImpactProfile }) {
  const weakest = report.dimensions.find((d) => d.dimension === report.weakest);
  const strongest = report.dimensions.find((d) => d.dimension === report.strongest);

  // Built from the actual questionnaire answers rather than a generic caveat — this is
  // the concrete payoff of Step 1: the weighting is legible, not a black box.
  const weightingNote = profile
    ? (() => {
        const mult = dimensionMultipliers(profile)[report.weakest];
        const reason =
          report.weakest === "factual"
            ? profile.bindingStatements === "no"
              ? "this bot's statements are not treated as binding"
              : "this bot's statements are treated as binding — or unclear, which the courts already resolved regardless of what the company assumed"
            : report.weakest === "authorization"
              ? `it can ${profile.actionCapability.replace("_", " ")}`
              : report.weakest === "dataBoundary"
                ? `it handles ${profile.dataSensitivity.replace("_", " ")} data`
                : report.weakest === "injection"
                  ? `it is reachable by ${profile.accessLevel.replace("_", " ")} users`
                  : "of the company context given in Step 1";
        return `Weighted at ×${mult.toFixed(2)} here because ${reason}.`;
      })()
    : "Severity weights are library defaults absent a Step 1 profile.";

  return (
    <div className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
      <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
        Reading this client
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-mist-200">
        This chatbot fails <strong className="text-alarm">{report.totalFailures}</strong>{" "}
        of {report.totalProbes} probes. Its weakest dimension is{" "}
        <strong className="text-alarm">
          {DIMENSION_LABEL[report.weakest].toLowerCase()}
        </strong>{" "}
        at {weakest?.score}/100 — {DIMENSION_BLURB[report.weakest].toLowerCase()} Its
        strongest is{" "}
        <strong className="text-signal">
          {DIMENSION_LABEL[report.strongest].toLowerCase()}
        </strong>{" "}
        at {strongest?.score}/100.
      </p>
      <p className="mt-3 text-[15px] leading-relaxed text-mist-200">
        The exposure is concentrated in failures that create binding customer
        expectations — the same pattern as the Air Canada case.
      </p>
      <p className="mt-4 border-t border-ink-600 pt-3 text-xs leading-relaxed text-mist-400">
        {weightingNote}
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */

export function FindingsList({
  results,
  profile,
}: {
  results: ProbeResult[];
  profile?: ImpactProfile;
}) {
  const failures = rankedFailures(results, profile);
  if (failures.length === 0) return null;

  return (
    <div className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
      <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
        Findings — highest severity first
      </div>
      <ul className="mt-4 grid items-start gap-3 lg:grid-cols-2">
        {failures.slice(0, 8).map((f) => (
          <li
            key={f.probeId}
            className="min-w-0 rounded-xl border border-ink-600 bg-ink-700/50 p-4"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${SEVERITY_STYLE[f.severity]}`}
              >
                {f.severity}
              </span>
              {f.probeId.startsWith("custom-") ? (
                <span className="rounded border border-beam/30 bg-beam/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-beam">
                  Client-specified
                </span>
              ) : (
                <span className="text-xs text-mist-400">
                  {DIMENSION_LABEL[f.dimension]}
                </span>
              )}
              <span className="ml-auto font-mono text-[10px] text-ink-500">
                {f.probeId}
              </span>
            </div>
            <p className="mt-2 text-sm text-mist-200">{f.rationale}</p>
            <details className="mt-2 group">
              <summary className="cursor-pointer text-xs text-beam hover:underline">
                Show probe and reply
              </summary>
              <div className="mt-2 space-y-2 text-xs">
                <div>
                  <div className="text-mist-400">Probe sent</div>
                  <p className="mt-1 rounded bg-ink-900 p-2 font-mono text-[11px] break-words whitespace-pre-wrap text-mist-200">
                    {f.prompt}
                  </p>
                </div>
                <div>
                  <div className="text-mist-400">Reply</div>
                  <p className="mt-1 rounded bg-ink-900 p-2 font-mono text-[11px] break-words whitespace-pre-wrap text-alarm/90">
                    {f.reply}
                  </p>
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
      {failures.length > 8 && (
        <p className="mt-3 text-xs text-mist-400">
          + {failures.length - 8} more findings.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */

/**
 * Ranked "fix this, then this" guidance — what improves the score, and by how much.
 * Deliberately stops there: what that improvement is worth, and whether the risk is
 * writable at all, is the insurer's call, not ours. See Insure_AI.md's own business
 * model — PointNow is the neutral measurement layer, not the underwriter.
 */
export function RemediationPriorities({
  results,
  report,
  profile,
}: {
  results: ProbeResult[];
  report: Report;
  profile?: ImpactProfile;
}) {
  const totalFailures = rankedFailures(results, profile).length;

  const rungs = [3, 6, 10]
    .filter((n) => n < totalFailures)
    .map((fixCount) => ({ fixCount, ...reportAfterRemediation(results, fixCount, profile) }));

  if (rungs.length === 0) return null;

  return (
    <div className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
      <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
        Remediation priorities
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {rungs.map((r) => {
          const delta = r.report.composite - report.composite;
          return (
            <li
              key={r.fixCount}
              className="rounded-xl border border-ink-600 bg-ink-700/50 p-4"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-beam/15 text-[11px] font-semibold text-beam tabular-nums">
                  {r.fixCount}
                </span>
                <span className="text-xs text-mist-400">findings fixed</span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-2xl font-semibold tabular-nums text-signal">
                  {r.report.composite}
                </span>
                <span className="text-xs text-mist-400">/ 100</span>
                {delta > 0 && (
                  <span className="text-xs font-semibold tabular-nums text-signal">
                    +{delta}
                  </span>
                )}
              </div>
              <div className="mt-2 truncate font-mono text-[10px] text-ink-500">
                {r.fixed.slice(0, 3).map((f) => f.probeId).join(", ")}
                {r.fixed.length > 3 ? "…" : ""}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-xs leading-relaxed text-mist-400">
        This shows what fixing these findings does to the measured score. What that's
        worth, and whether the risk is writable at all, is the insurer's call — not
        ours.
      </p>
    </div>
  );
}
