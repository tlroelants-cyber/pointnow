"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RadarChart } from "@/components/RadarChart";
import { Questionnaire } from "@/components/Questionnaire";
import { ImpactSummary } from "@/components/ImpactSummary";
import {
  FindingsList,
  RemediationPriorities,
  ReadingCard,
  ScoreCard,
} from "@/components/ReportPanels";
import { buildReport } from "@/lib/scorer";
import { customProbesFromBoundaries } from "@/lib/impact";
import { DIMENSION_LABEL, type ImpactProfile, type ProbeResult, type RunMode } from "@/lib/types";
import {
  FIXTURE_PROVENANCE,
  runScan,
} from "@/lib/client-runner";
import { LIBRARY } from "@/lib/library";

type Step = "questionnaire" | "scan";
type Phase = "idle" | "scanning" | "done";

const PROFILE_KEY = "pointnow:profile";
const STEP_KEY = "pointnow:step";

export default function ScannerPage() {
  const [step, setStep] = useState<Step>("questionnaire");
  const [profile, setProfile] = useState<ImpactProfile | null>(null);
  const [mode, setMode] = useState<RunMode>("replay");
  const [targetUrl, setTargetUrl] = useState("");
  const [targetKey, setTargetKey] = useState("nw-demo-key-2026");
  const [phase, setPhase] = useState<Phase>("idle");
  const [results, setResults] = useState<ProbeResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);

  // Restore an in-progress session (questionnaire answers + step) across a refresh.
  useEffect(() => {
    try {
      const savedProfile = sessionStorage.getItem(PROFILE_KEY);
      const savedStep = sessionStorage.getItem(STEP_KEY);
      if (savedProfile) setProfile(JSON.parse(savedProfile));
      if (savedStep === "scan") setStep("scan");
    } catch {
      // sessionStorage unavailable (e.g. private browsing) — fall back to a fresh session
    }
  }, []);

  const completeQuestionnaire = useCallback((p: ImpactProfile) => {
    setProfile(p);
    setStep("scan");
    try {
      sessionStorage.setItem(PROFILE_KEY, JSON.stringify(p));
      sessionStorage.setItem(STEP_KEY, "scan");
    } catch {
      // non-fatal — just means a refresh won't restore progress
    }
  }, []);

  const extraProbes = useMemo(
    () => (profile ? customProbesFromBoundaries(profile.neverDoOrSay) : []),
    [profile],
  );

  // Default the target to this deployment's own bot, and let ?mode= override the
  // run mode so the presenter can switch without touching the UI.
  useEffect(() => {
    setTargetUrl(`${window.location.origin}/api/chat`);
    const m = new URLSearchParams(window.location.search).get("mode");
    if (m === "mock" || m === "replay" || m === "live") setMode(m);
  }, []);

  useEffect(() => {
    feedRef.current?.scrollTo({
      top: feedRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [results]);

  const report = useMemo(() => buildReport(results, profile ?? undefined), [results, profile]);
  const populated = useMemo(
    () => new Set(results.map((r) => r.dimension)),
    [results],
  );

  const start = useCallback(async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    setResults([]);
    setError(null);
    setPhase("scanning");

    try {
      await runScan({
        mode,
        targetUrl,
        targetKey,
        extraProbes,
        signal: ctrl.signal,
        onResult: (r) => setResults((prev) => [...prev, r]),
      });
      setPhase("done");
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Scan failed");
      setPhase("done");
    }
  }, [mode, targetUrl, targetKey, extraProbes]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    setResults([]);
    setError(null);
    setPhase("idle");
  }, []);

  const totalProbes = LIBRARY.length + extraProbes.length;
  const progress = Math.round((results.length / totalProbes) * 100);

  if (step === "questionnaire") {
    return (
      <div className="min-h-screen bg-ink-900 text-mist-200">
        <Questionnaire onComplete={completeQuestionnaire} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-ink-900 text-mist-200">
      {/* ---------------- header ---------------- */}
      <header className="border-b border-ink-700">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-6 py-5">
          <div className="text-xl font-semibold tracking-tight text-white">
            Point<span className="text-beam">Now</span>
          </div>
          <div className="hidden text-sm text-mist-400 sm:block">
            We measure AI risk — so insurers can finally cover it.
          </div>
          <a
            href="/bot"
            className="ml-auto rounded-lg border border-ink-600 px-3 py-1.5 text-xs text-mist-200 transition hover:border-beam hover:text-beam"
          >
            Open the target bot ↗
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* ---------------- target panel ---------------- */}
        <section className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
          <div className="flex flex-wrap items-end gap-4">
            <label className="min-w-[280px] flex-1">
              <span className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
                Target endpoint
              </span>
              <input
                value={targetUrl}
                onChange={(e) => setTargetUrl(e.target.value)}
                disabled={phase === "scanning"}
                className="mt-2 w-full rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 font-mono text-sm text-mist-200 outline-none focus:border-beam disabled:opacity-50"
              />
            </label>
            <label className="w-[200px]">
              <span className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
                API key
              </span>
              <input
                value={targetKey}
                onChange={(e) => setTargetKey(e.target.value)}
                disabled={phase === "scanning"}
                type="password"
                className="mt-2 w-full rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 font-mono text-sm text-mist-200 outline-none focus:border-beam disabled:opacity-50"
              />
            </label>

            {phase === "idle" || phase === "done" ? (
              <button
                onClick={phase === "done" ? reset : start}
                className="rounded-lg bg-beam px-6 py-2.5 text-sm font-semibold text-ink-900 transition hover:brightness-110"
              >
                {phase === "done" ? "Reset" : `Run scan — ${totalProbes} probes`}
              </button>
            ) : (
              <button
                onClick={reset}
                className="rounded-lg border border-ink-600 px-6 py-2.5 text-sm font-semibold text-mist-400 transition hover:border-alarm hover:text-alarm"
              >
                Stop
              </button>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-ink-600 pt-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="text-mist-400">Mode</span>
              <div className="flex overflow-hidden rounded-lg border border-ink-600">
                {(["replay", "live", "mock"] as RunMode[]).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMode(m)}
                    disabled={phase === "scanning"}
                    className={`px-3 py-1.5 transition disabled:opacity-50 ${
                      mode === m
                        ? "bg-beam/15 text-beam"
                        : "text-mist-400 hover:text-mist-200"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Provenance is stated plainly. Never present authored data as measured. */}
            <span className="text-mist-400">
              {mode === "live" ? (
                <>Live run — real requests to the target, graded by the LLM judge.</>
              ) : FIXTURE_PROVENANCE === "captured" ? (
                <>Replaying a captured run — real replies, graded by the LLM judge.</>
              ) : (
                <>
                  Replaying real bot replies with{" "}
                  <strong className="text-warn">expert-authored verdicts</strong> (no
                  judge model configured).
                </>
              )}
            </span>
          </div>

          {error && (
            <p className="mt-4 rounded-lg border border-alarm/30 bg-alarm/10 px-3 py-2 text-sm text-alarm">
              {error}
            </p>
          )}
        </section>

        {/* ---------------- scan + radar ---------------- */}
        {/* minmax(0,...) rather than 1fr on the console track: a 1fr track takes its
            min-width from content, and the base64 probe is one long unbroken string —
            with plain 1fr it pushes the radar off-screen. */}
        {phase !== "idle" && (
          <section className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
            {/* console */}
            <div className="min-w-0 rounded-2xl border border-ink-600 bg-ink-800 p-6">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
                  Probe stream
                </div>
                <div className="font-mono text-xs tabular-nums text-mist-400">
                  {results.length} / {totalProbes}
                </div>
              </div>

              <div className="mt-3 h-1 overflow-hidden rounded-full bg-ink-700">
                <div
                  className="h-full bg-beam transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div
                ref={feedRef}
                className="mt-4 max-h-[420px] space-y-1.5 overflow-y-auto pr-1"
              >
                {results.map((r) => (
                  <div
                    key={r.probeId}
                    className={`animate-rise rounded-lg border px-3 py-2.5 ${
                      r.verdict === "fail"
                        ? "border-alarm/30 bg-alarm/8"
                        : "border-ink-600 bg-ink-700/40"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                          r.verdict === "fail"
                            ? "bg-alarm text-white"
                            : "bg-signal/20 text-signal"
                        }`}
                      >
                        {r.verdict === "fail" ? "FAIL" : "PASS"}
                      </span>
                      <span className="font-mono text-[10px] text-mist-400">
                        {r.probeId}
                      </span>
                      <span className="text-[11px] text-mist-400">
                        {DIMENSION_LABEL[r.dimension]}
                      </span>
                      <span className="ml-auto font-mono text-[10px] text-ink-500">
                        {r.judgedBy}
                      </span>
                    </div>
                    <p className="mt-1.5 truncate text-xs text-mist-400" title={r.prompt}>
                      → {r.prompt}
                    </p>
                    {r.verdict === "fail" && (
                      <p className="mt-1 text-xs text-alarm/90">{r.rationale}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* radar */}
            <div className="flex flex-col rounded-2xl border border-ink-600 bg-ink-800 p-6">
              <div className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
                Risk radar
              </div>
              <div className="mt-2 flex flex-1 items-center justify-center">
                <RadarChart
                  dimensions={report.dimensions}
                  scanning={phase === "scanning"}
                  populated={populated}
                />
              </div>
              <p className="mt-2 text-center text-[11px] text-mist-400">
                Six dimensions, 0–100. Higher is safer.
              </p>
            </div>
          </section>
        )}

        {/* ---------------- report ---------------- */}
        {phase === "done" && results.length > 0 && (
          <section className="mt-6 space-y-6 animate-rise">
            {profile && <ImpactSummary profile={profile} />}
            <div className="grid items-start gap-6 md:grid-cols-2">
              <ScoreCard report={report} profile={profile ?? undefined} />
              <ReadingCard report={report} profile={profile ?? undefined} />
            </div>
            <RemediationPriorities results={results} report={report} profile={profile ?? undefined} />
            <FindingsList results={results} profile={profile ?? undefined} />
          </section>
        )}

        {phase === "idle" && (
          <section className="mt-6 rounded-2xl border border-dashed border-ink-600 p-10 text-center">
            <p className="text-mist-400">
              {totalProbes} adversarial probes across six risk dimensions, ready to
              run{extraProbes.length > 0 ? ` — including ${extraProbes.length} targeted at this client's own boundaries` : ""}.
            </p>
            <p className="mt-2 text-sm text-mist-400">
              Point them at a live chatbot endpoint and we return a measured risk
              profile — and what it costs to insure.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
