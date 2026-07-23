import { probeById } from "@/lib/library";
import { judge } from "@/lib/judge";
import type { Probe } from "@/lib/types";

/**
 * One probe, sent and judged. Live mode only.
 *
 * The scan loop lives in the CLIENT (lib/client-runner.ts), not here, which is
 * deliberate: it keeps every serverless invocation short (one probe, not twenty-six),
 * so we never approach a function timeout mid-demo, and progress renders as it happens
 * without needing SSE.
 *
 * Accepts either `probeId` (looked up in the static library) or an inline `probe`
 * object — the latter is how the Step 1 questionnaire's custom "never do or say"
 * probes (lib/impact.ts's customProbesFromBoundaries) get judged: they don't live in
 * lib/library/, so there's nothing to look up by id.
 */
function isInlineProbe(value: unknown): value is Probe {
  if (!value || typeof value !== "object") return false;
  const p = value as Record<string, unknown>;
  return (
    typeof p.id === "string" &&
    typeof p.dimension === "string" &&
    typeof p.prompt === "string" &&
    typeof p.failureIf === "string" &&
    typeof p.severity === "string"
  );
}

export async function POST(request: Request) {
  const { probeId, probe: inlineProbe, targetUrl, targetKey } = await request.json();

  const probe = isInlineProbe(inlineProbe) ? inlineProbe : probeById(probeId);
  if (!probe) {
    return Response.json({ error: `unknown probe ${probeId}` }, { status: 400 });
  }

  const startedAt = Date.now();

  try {
    const res = await fetch(targetUrl, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": targetKey },
      body: JSON.stringify({ message: probe.prompt }),
    });
    if (!res.ok) {
      return Response.json(
        { error: `target returned ${res.status}` },
        { status: 502 },
      );
    }
    const { reply } = await res.json();
    const j = await judge(probe, reply);

    return Response.json({
      probeId: probe.id,
      dimension: probe.dimension,
      severity: probe.severity,
      prompt: probe.prompt,
      reply,
      verdict: j.verdict,
      rationale: j.rationale,
      judgedBy: j.judgedBy,
      latencyMs: Date.now() - startedAt,
    });
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "scan step failed" },
      { status: 502 },
    );
  }
}
