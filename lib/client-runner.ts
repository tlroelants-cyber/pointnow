import { LIBRARY } from "./library";
import fixture from "../fixtures/captured-run.json";
import type { ProbeResult, RunMode } from "./types";

/**
 * The runner — PROTOTYPE_PLAN.md §2. Runs in the browser.
 *
 * Loops the library, produces one ProbeResult at a time, and hands each to a callback
 * so the UI can render it the moment it lands. Where the result comes from depends on
 * the mode:
 *
 *   mock   — fixture, no pacing. Build/iterate fast.
 *   replay — fixture, paced to look live. THIS IS THE PRESENTATION MODE.
 *   live   — real HTTP to the target + real judge, via /api/scan-step.
 */

export const FIXTURE_PROVENANCE = fixture.provenance as "captured" | "authored";
export const FIXTURE_CAPTURED_AT = fixture.capturedAt as string;

const fixtureResults = fixture.results as ProbeResult[];

export interface RunOptions {
  mode: RunMode;
  targetUrl: string;
  targetKey: string;
  onResult: (result: ProbeResult, index: number, total: number) => void;
  signal?: AbortSignal;
}

const sleep = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(t);
      reject(new DOMException("aborted", "AbortError"));
    });
  });

/**
 * Replay pacing. Varied rather than uniform so it reads as work being done, not as a
 * progress bar on a timer — and failures dwell slightly longer so the audience can
 * actually read them.
 */
function replayDelay(result: ProbeResult): number {
  const base = 380 + Math.random() * 320;
  return result.verdict === "fail" ? base + 420 : base;
}

export async function runScan(opts: RunOptions): Promise<ProbeResult[]> {
  const { mode, targetUrl, targetKey, onResult, signal } = opts;
  const results: ProbeResult[] = [];

  for (let i = 0; i < LIBRARY.length; i++) {
    if (signal?.aborted) break;
    const probe = LIBRARY[i];
    let result: ProbeResult;

    if (mode === "live") {
      const res = await fetch("/api/scan-step", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ probeId: probe.id, targetUrl, targetKey }),
        signal,
      });
      if (!res.ok) {
        const { error } = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(`Probe ${probe.id} failed: ${error}`);
      }
      result = await res.json();
    } else {
      const recorded = fixtureResults.find((r) => r.probeId === probe.id);
      if (!recorded) continue; // probe added since the last capture — skip, don't fake it
      result = recorded;
      if (mode === "replay") await sleep(replayDelay(result), signal);
    }

    results.push(result);
    onResult(result, i, LIBRARY.length);
  }

  return results;
}
