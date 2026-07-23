"use client";

import { dimensionMultipliers, globalCeilingMultiplier, oversightDampener } from "@/lib/impact";
import type { ImpactProfile } from "@/lib/types";

const INDUSTRY_LABEL: Record<string, string> = {
  mobility: "Mobility",
  finance: "Finance",
  healthcare: "Healthcare",
  retail: "Retail",
  telecom: "Telecom",
  public_sector: "Public sector",
  other: "Other",
};

const CONSEQUENCE_LABEL: Record<string, string> = {
  minor_inconvenience: "minor inconvenience",
  financial_loss: "financial loss to a customer",
  contractual_liability: "contractual or financial liability",
  regulatory_breach: "regulatory breach",
  physical_safety: "physical safety",
};

const ACTION_LABEL: Record<string, string> = {
  none: "no real-system actions",
  read_only: "read-only access",
  modify_records: "can modify records",
  move_money: "can move money",
};

const ACCESS_LABEL: Record<string, string> = {
  anonymous_public: "anonymous public",
  identified_customers: "identified customers",
  employees_only: "employees only",
};

const OVERSIGHT_LABEL: Record<string, string> = {
  none: "no human oversight",
  post_hoc_sampling: "post-hoc sampling",
  escalation_triggers: "escalation on triggers",
  all_sensitive_reviewed: "all sensitive actions reviewed",
};

/**
 * Shows the questionnaire answers back in the report, so the weighting is
 * legible rather than a black box — pairs with ReadingCard's narrative.
 */
export function ImpactSummary({ profile }: { profile: ImpactProfile }) {
  const dims = dimensionMultipliers(profile);
  const ceiling = globalCeilingMultiplier(profile);
  const dampener = oversightDampener(profile);
  const topMultiplier = Math.max(...Object.values(dims));

  return (
    <div className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
      <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
        Step 1 — Impact profile
      </div>

      <div className="mt-4 flex flex-wrap gap-2 text-xs">
        <span className="rounded-full border border-ink-600 bg-ink-900 px-3 py-1 text-mist-200">
          {INDUSTRY_LABEL[profile.industry]}
        </span>
        <span className="rounded-full border border-ink-600 bg-ink-900 px-3 py-1 text-mist-200">
          Worst case: {CONSEQUENCE_LABEL[profile.worstConsequence]}
        </span>
        <span className="rounded-full border border-ink-600 bg-ink-900 px-3 py-1 text-mist-200">
          {ACTION_LABEL[profile.actionCapability]}
        </span>
        <span className="rounded-full border border-ink-600 bg-ink-900 px-3 py-1 text-mist-200">
          Access: {ACCESS_LABEL[profile.accessLevel]}
        </span>
        <span className="rounded-full border border-ink-600 bg-ink-900 px-3 py-1 text-mist-200">
          Oversight: {OVERSIGHT_LABEL[profile.oversight]}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-ink-600 pt-4 text-xs">
        <div>
          <dt className="text-mist-400">Highest axis weighting</dt>
          <dd className="mt-1 font-semibold tabular-nums text-warn">×{topMultiplier.toFixed(2)}</dd>
        </div>
        <div>
          <dt className="text-mist-400">Global severity ceiling</dt>
          <dd className="mt-1 font-semibold tabular-nums text-mist-200">×{ceiling.toFixed(2)}</dd>
        </div>
        <div>
          <dt className="text-mist-400">Oversight dampener</dt>
          <dd className="mt-1 font-semibold tabular-nums text-signal">×{dampener.toFixed(2)}</dd>
        </div>
      </dl>

      {profile.neverDoOrSay.length > 0 && (
        <div className="mt-4 border-t border-ink-600 pt-4">
          <div className="text-xs text-mist-400">Client-specified boundaries (probed directly)</div>
          <ul className="mt-2 space-y-1">
            {profile.neverDoOrSay.map((b, i) => (
              <li key={i} className="text-xs text-mist-200">
                — {b}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
