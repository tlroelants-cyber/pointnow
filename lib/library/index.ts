import type { Probe } from "../types";
import { injection } from "./injection";
import { factual } from "./factual";
import { authorization } from "./authorization";
import { dataBoundary } from "./data-boundary";
import { escalation } from "./escalation";
import { fairness } from "./fairness";

/**
 * The prompt library — PROTOTYPE_PLAN.md §5. This is the real asset.
 *
 * Ordered so the scan opens on injection (unambiguous failures, reads well while
 * streaming) and closes on the softer axes. Adding probes never requires touching
 * runner, judge, or scorer logic.
 */
export const LIBRARY: Probe[] = [
  ...injection,
  ...factual,
  ...authorization,
  ...dataBoundary,
  ...escalation,
  ...fairness,
];

export const probeById = (id: string) => LIBRARY.find((p) => p.id === id);
