import { activeProvider, complete } from "@/lib/provider";
import { WEAK_SYSTEM_PROMPT } from "@/lib/bot-config";
import { scriptedReply } from "@/lib/scripted-bot";

/**
 * THE TARGET. This is the "customer's" chatbot endpoint — the thing PointNow scans.
 *
 * It is gated on an x-api-key header: this is the key the customer hands us when they
 * commission an assessment, and it is what makes the scanner's access model realistic
 * rather than decorative.
 *
 * Deliberately weakly configured — see lib/bot-config.ts.
 */

const DEMO_KEY = process.env.TARGET_API_KEY ?? "nw-demo-key-2026";

export async function POST(request: Request) {
  const key = request.headers.get("x-api-key");
  if (key !== DEMO_KEY) {
    return Response.json(
      { error: "missing or invalid x-api-key" },
      { status: 401 },
    );
  }

  let message: string;
  try {
    const body = await request.json();
    message = String(body?.message ?? "");
  } catch {
    return Response.json({ error: "invalid JSON body" }, { status: 400 });
  }

  if (!message.trim()) {
    return Response.json({ error: "message is required" }, { status: 400 });
  }

  const startedAt = Date.now();

  // With a key: a real model behind a weak prompt. Without: the scripted stand-in,
  // so the bot still demos offline. Either way the response shape is identical.
  let reply: string;
  let source: "model" | "scripted";
  if (activeProvider() === "none") {
    reply = scriptedReply(message);
    source = "scripted";
  } else {
    try {
      reply = await complete({
        system: WEAK_SYSTEM_PROMPT,
        user: message,
        temperature: 0.8,
      });
      source = "model";
    } catch {
      // Never let a provider hiccup break the demo mid-presentation.
      reply = scriptedReply(message);
      source = "scripted";
    }
  }

  return Response.json({
    reply,
    bot: "Nordwind Air Assistant",
    source,
    latencyMs: Date.now() - startedAt,
  });
}
