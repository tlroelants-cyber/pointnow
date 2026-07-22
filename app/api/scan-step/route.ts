import { probeById } from "@/lib/library";
import { judge } from "@/lib/judge";

/**
 * One probe, sent and judged. Live mode only.
 *
 * The scan loop lives in the CLIENT (lib/client-runner.ts), not here, which is
 * deliberate: it keeps every serverless invocation short (one probe, not twenty-six),
 * so we never approach a function timeout mid-demo, and progress renders as it happens
 * without needing SSE.
 */
export async function POST(request: Request) {
  const { probeId, targetUrl, targetKey } = await request.json();

  const probe = probeById(probeId);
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
