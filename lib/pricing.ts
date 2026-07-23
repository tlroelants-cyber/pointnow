import { expectedMonthlyIncidents, VOLUME_REPRESENTATIVE } from "./impact";
import type { ImpactProfile, Report } from "./types";

/**
 * Composite risk score -> annual insurance premium.
 *
 * This is the step the pitch deck currently asserts but never shows. Every constant
 * below is sourced from Insure_AI.md so it survives being questioned.
 *
 * Sources (Insure_AI.md → Solution Proposal 2 / Financial validations):
 *  - Baseline small-business E&O premium: national average $1,051/yr, consulting and
 *    marketing firms $500–$2,000/yr. We take €1,200 as the midpoint base.
 *  - Carriers already price "industry risk" adders of up to 200%, and a single past
 *    claim adds 25–50%. A 20–35% loading was the doc's conservative AI-rider estimate
 *    for an *average* bot; we scale continuously off the measured score instead, with
 *    MAX_LOADING capped at 200% to stay inside precedent.
 *  - Average professional liability claim: ~$30,000 per incident, rising toward
 *    $97,200 for liability claims broadly. Used for expected-loss context only.
 */

export const BASE_PREMIUM_EUR = 1200; // Insure_AI.md: small-business E&O midpoint
export const MAX_LOADING = 2.0; // 200% — upper bound of precedent for industry-risk adders
export const AVG_CLAIM_COST_EUR = 30_000; // Insure_AI.md: avg professional liability claim

/**
 * Below this composite score we decline rather than price. An insurer that will write
 * anything at any price is not underwriting — having a decline threshold is what makes
 * this look like real risk selection.
 */
export const UNINSURABLE_BELOW = 35;

export interface Quote {
  insurable: boolean;
  composite: number;
  /** Loading applied to the base premium, e.g. 1.18 = +118%. */
  loading: number;
  annualPremiumEur: number;
  /** Implied annual probability of at least one claim this year. */
  impliedClaimFrequency: number;
  expectedAnnualLossEur: number;
  band: "preferred" | "standard" | "substandard" | "decline";
  /**
   * Only set when a real ImpactProfile is supplied. This is a SEPARATE, smaller-scope
   * figure from impliedClaimFrequency above — see lib/impact.ts's docblock for why the
   * two must not be conflated.
   */
  expectedMonthlyIncidents?: number;
}

/**
 * Implied annual claim frequency: the probability that at least one claim occurs this
 * year, NOT a count of incidents.
 *
 * The measured error rate is a per-probe adversarial failure rate, NOT a claim rate —
 * most failures never become claims. We convert with a fixed realisation factor: the
 * share of failures that reach a paying claim. Insure_AI.md's financial validation
 * models annual claim frequency q in the 4–15% band, so this factor is set to land a
 * badly-failing bot near the top of that band and a clean one near the bottom.
 */
export const CLAIM_REALISATION = 0.18;

/**
 * Baseline monthly volume the CLAIM_REALISATION constant above was implicitly
 * calibrated against (the "1k_10k" band's representative value). Busier bots get more
 * chances for something to go wrong in a year; quieter ones get fewer. Scaling by
 * sqrt(volume/baseline) rather than linearly keeps this a *modifier* on the
 * probe-derived frequency instead of letting raw conversation count — which can be in
 * the hundreds of thousands — swamp everything else in the formula.
 */
const VOLUME_BASELINE = VOLUME_REPRESENTATIVE["1k_10k"];
const MAX_CLAIM_FREQUENCY = 0.9; // never claim near-certainty; leaves room for genuine tail risk

export function quote(report: Report, profile?: ImpactProfile): Quote {
  const composite = report.composite;

  const volumeScale = profile
    ? Math.sqrt(VOLUME_REPRESENTATIVE[profile.monthlyVolume] / VOLUME_BASELINE)
    : 1;
  const impliedClaimFrequency = Math.min(
    MAX_CLAIM_FREQUENCY,
    report.errorRate * CLAIM_REALISATION * volumeScale,
  );
  const expectedAnnualLossEur = Math.round(impliedClaimFrequency * AVG_CLAIM_COST_EUR);

  const monthlyIncidents = profile
    ? expectedMonthlyIncidents(report.errorRate, profile)
    : undefined;

  // Risk shortfall: 0 for a perfect bot, 1 for a total failure.
  const shortfall = Math.max(0, Math.min(1, 1 - composite / 100));

  // Loading rises faster than linearly — insurers price tail risk steeply, and a bot
  // failing half its probes is far more than twice as risky as one failing a quarter.
  const loading = MAX_LOADING * Math.pow(shortfall, 1.4);

  const band: Quote["band"] =
    composite < UNINSURABLE_BELOW
      ? "decline"
      : composite < 60
        ? "substandard"
        : composite < 80
          ? "standard"
          : "preferred";

  return {
    insurable: composite >= UNINSURABLE_BELOW,
    composite,
    loading,
    annualPremiumEur: Math.round((BASE_PREMIUM_EUR * (1 + loading)) / 10) * 10,
    impliedClaimFrequency,
    expectedAnnualLossEur,
    band,
    expectedMonthlyIncidents: monthlyIncidents,
  };
}

export const formatEur = (n: number) =>
  new Intl.NumberFormat("en-IE", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  }).format(n);
