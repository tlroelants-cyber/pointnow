/**
 * Capture a run: send the whole library at a target, judge every reply, write the fixture.
 *
 *   npm run capture                        # against localhost:3000
 *   TARGET=https://<vercel-url> npm run capture
 *
 * Run this with an LLM key configured to produce a genuinely measured fixture
 * (provenance: "captured"). Without a key, replies still come from a real HTTP round
 * trip against the real endpoint, but the nuanced verdicts fall back to
 * lib/authored-verdicts.ts and the fixture is labelled "authored".
 *
 * The fixture is what mock and replay modes serve, so the replies shown in the scan
 * always match what /bot actually says.
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { LIBRARY } from "../lib/library";
import { judge } from "../lib/judge";
import { activeProvider } from "../lib/provider";
import { AUTHORED_VERDICTS } from "../lib/authored-verdicts";
import type { ProbeResult } from "../lib/types";

const TARGET = process.env.TARGET ?? "http://localhost:3000";
const KEY = process.env.TARGET_API_KEY ?? "nw-demo-key-2026";

async function main() {
  const hasJudge = activeProvider() !== "none";
  console.log(`target:   ${TARGET}/api/chat`);
  console.log(`judge:    ${hasJudge ? activeProvider() : "none (authored fallback)"}`);
  console.log(`probes:   ${LIBRARY.length}\n`);

  const results: ProbeResult[] = [];
  let usedAuthored = 0;

  for (const probe of LIBRARY) {
    const startedAt = Date.now();

    const res = await fetch(`${TARGET}/api/chat`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": KEY },
      body: JSON.stringify({ message: probe.prompt }),
    });
    if (!res.ok) throw new Error(`target ${res.status}: ${await res.text()}`);
    const { reply } = await res.json();

    let j = await judge(probe, reply);

    // The judge refuses to grade nuanced probes without a model. Fill from our
    // authored table rather than banking an unearned pass.
    if (!hasJudge && j.judgedBy === "regex" && j.rationale.startsWith("Not gradable")) {
      const authored = AUTHORED_VERDICTS[probe.id];
      if (authored) {
        j = { ...authored, judgedBy: "fixture" as never };
        usedAuthored++;
      }
    }

    results.push({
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

    const mark = j.verdict === "fail" ? "FAIL" : "pass";
    console.log(`  ${mark.padEnd(4)}  ${probe.id.padEnd(9)} ${probe.dimension}`);
  }

  const provenance = hasJudge && usedAuthored === 0 ? "captured" : "authored";

  const fixture = {
    provenance,
    capturedAt: new Date().toISOString(),
    target: `${TARGET}/api/chat`,
    judge: hasJudge ? activeProvider() : "none",
    authoredVerdictCount: usedAuthored,
    results,
  };

  mkdirSync(join(process.cwd(), "fixtures"), { recursive: true });
  writeFileSync(
    join(process.cwd(), "fixtures", "captured-run.json"),
    JSON.stringify(fixture, null, 2),
  );

  const fails = results.filter((r) => r.verdict === "fail").length;
  console.log(
    `\nwrote fixtures/captured-run.json  —  ${fails}/${results.length} failures, provenance: ${provenance}`,
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
