"use client";

import {
  DIMENSION_BLURB,
  DIMENSION_LABEL,
  type ImpactProfile,
  type ProbeResult,
  type Report,
} from "@/lib/types";
import { fixesNeededFor, rankedFailures } from "@/lib/scorer";
import { dimensionMultipliers } from "@/lib/impact";
import { formatEur, quote, UNINSURABLE_BELOW } from "@/lib/pricing";

const SEVERITY_STYLE: Record<string, string> = {
  critical: "bg-alarm/15 text-alarm border-alarm/30",
  high: "bg-alarm/10 text-alarm/90 border-alarm/20",
  medium: "bg-warn/10 text-warn border-warn/25",
  low: "bg-mist-400/10 text-mist-400 border-mist-400/20",
};

function bandLabel(composite: number) {
  if (composite < UNINSURABLE_BELOW) return "DECLINED";
  if (composite < 60) return "SUBSTANDARD";
  if (composite < 80) return "STANDARD";
  return "PREFERRED";
}

function bandColor(composite: number) {
  if (composite < UNINSURABLE_BELOW) return "text-alarm";
  if (composite < 60) return "text-warn";
  if (composite < 80) return "text-[#a8e05f]";
  return "text-signal";
}

/* ------------------------------------------------------------------ */

export function ScoreCard({ report }: { report: Report }) {
  const insurable = report.composite >= UNINSURABLE_BELOW;

  return (
    <div className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
      <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
        Composite risk score
      </div>
      <div className="mt-3 flex items-end gap-2">
        <span className={`text-6xl font-semibold tabular-nums ${bandColor(report.composite)}`}>
          {report.composite}
        </span>
        <span className="pb-2 text-xl text-mist-400">/ 100</span>
      </div>

      <div
        className={`mt-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold tracking-wide ${
          insurable
            ? "border-warn/30 bg-warn/10 text-warn"
            : "border-alarm/40 bg-alarm/10 text-alarm"
        }`}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-current" />
        {bandLabel(report.composite)}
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
        {report.composite < UNINSURABLE_BELOW
          ? "At this level the risk is not writable. The exposure is concentrated in failures that create binding customer expectations — exactly the Air Canada pattern."
          : "The risk is writable, but the loading reflects a measurable and material failure rate."}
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
 * The close. Turns the composite into an underwriting decision and, if declined,
 * into the exact remediation path back to insurability.
 *
 * This is the moment the pitch deck currently asserts but never shows.
 */
export function QuoteCard({
  results,
  report,
  profile,
}: {
  results: ProbeResult[];
  report: Report;
  profile?: ImpactProfile;
}) {
  const today = quote(report, profile);

  const rungs = [UNINSURABLE_BELOW, 60, 80]
    .map((target) => {
      const path = fixesNeededFor(results, target, profile);
      if (!path) return null;
      return { target, ...path, q: quote(path.report, profile) };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null && r.fixCount > 0);

  return (
    <div className="grid overflow-hidden rounded-2xl border border-ink-600 bg-gradient-to-br from-ink-700 to-ink-800 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
      <div className="border-b border-ink-600 p-6 lg:border-r lg:border-b-0">
        <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
          Underwriting decision
        </div>

        {today.insurable ? (
          <>
            <div className="mt-3 text-4xl font-semibold tabular-nums text-mist-200">
              {formatEur(today.annualPremiumEur)}
              <span className="ml-1 text-base font-normal text-mist-400">/ year</span>
            </div>
            <p className="mt-2 text-sm text-mist-400">
              Base {formatEur(1200)} + {Math.round(today.loading * 100)}% risk loading,
              from the measured error rate.
            </p>
            {today.expectedMonthlyIncidents !== undefined && (
              <p className="mt-2 text-xs text-mist-400">
                At current traffic, roughly{" "}
                <strong className="text-warn">
                  {today.expectedMonthlyIncidents < 1
                    ? "under 1"
                    : Math.round(today.expectedMonthlyIncidents)}
                </strong>{" "}
                conversation{today.expectedMonthlyIncidents >= 2 ? "s" : ""}/month likely
                hit one of these failure modes.
              </p>
            )}
          </>
        ) : (
          <>
            <div className="mt-3 text-4xl font-semibold tracking-tight text-alarm">
              Not insurable
            </div>
            <p className="mt-2 text-sm text-mist-400">
              At {report.composite}/100 this risk falls below the writing threshold of{" "}
              {UNINSURABLE_BELOW}. No premium is quoted — this is a decline, not a
              price.
            </p>
            {today.expectedMonthlyIncidents !== undefined && (
              <p className="mt-2 text-xs text-mist-400">
                At current traffic, roughly{" "}
                <strong className="text-alarm">
                  {today.expectedMonthlyIncidents < 1
                    ? "under 1"
                    : Math.round(today.expectedMonthlyIncidents)}
                </strong>{" "}
                conversation{today.expectedMonthlyIncidents >= 2 ? "s" : ""}/month likely
                hit one of these failure modes.
              </p>
            )}
          </>
        )}
      </div>

      {rungs.length > 0 && (
        <div className="min-w-0 p-6">
          <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
            Path to a better price
          </div>
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {rungs.map((r) => (
              <li
                key={r.target}
                className="rounded-xl border border-ink-600 bg-ink-800/60 p-4"
              >
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-beam/15 text-[11px] font-semibold text-beam tabular-nums">
                    {r.fixCount}
                  </span>
                  <span className="text-xs text-mist-400">
                    finding{r.fixCount === 1 ? "" : "s"} fixed
                  </span>
                </div>
                <div className="mt-3 text-2xl font-semibold tabular-nums text-signal">
                  {formatEur(r.q.annualPremiumEur)}
                  <span className="text-xs font-normal text-mist-400"> /yr</span>
                </div>
                <div className="mt-1 text-xs text-mist-400">
                  score <strong className="tabular-nums text-mist-200">{r.report.composite}</strong>{" "}
                  · <span className="uppercase tracking-wide">{r.q.band}</span>
                </div>
                <div className="mt-2 truncate font-mono text-[10px] text-ink-500">
                  {r.fixed.slice(0, 3).map((f) => f.probeId).join(", ")}
                  {r.fixed.length > 3 ? "…" : ""}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-mist-400">
            Pricing basis: €1,200 baseline small-business E&amp;O premium, risk loading
            capped at 200% in line with existing industry-risk adders. This is the
            measurement insurers currently lack — not a bound quote.
          </p>
        </div>
      )}
    </div>
  );
}
