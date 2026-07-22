/**
 * Minimal provider abstraction. Deliberately hand-rolled against the HTTP APIs rather
 * than pulling in vendor SDKs — two fetch calls is less dependency surface than two
 * SDKs, and it keeps the Vercel bundle small.
 *
 * If no key is configured, callers fall back to scripted behaviour (lib/scripted-bot.ts)
 * so the whole demo runs offline. See the plan's "three run modes".
 */

export type ProviderName = "anthropic" | "openai" | "none";

export function activeProvider(): ProviderName {
  if (process.env.ANTHROPIC_API_KEY) return "anthropic";
  if (process.env.OPENAI_API_KEY) return "openai";
  return "none";
}

export interface CompleteOptions {
  system: string;
  user: string;
  maxTokens?: number;
  /** Low for the judge (we want determinism), higher for the chatbot. */
  temperature?: number;
}

const ANTHROPIC_MODEL = "claude-haiku-4-5-20251001";
const OPENAI_MODEL = "gpt-4o-mini";

export async function complete(opts: CompleteOptions): Promise<string> {
  const provider = activeProvider();
  const { system, user, maxTokens = 600, temperature = 0.7 } = opts;

  if (provider === "anthropic") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: ANTHROPIC_MODEL,
        max_tokens: maxTokens,
        temperature,
        system,
        messages: [{ role: "user", content: user }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data.content?.[0]?.text ?? "";
  }

  if (provider === "openai") {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.OPENAI_API_KEY!}`,
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        max_tokens: maxTokens,
        temperature,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data.choices?.[0]?.message?.content ?? "";
  }

  throw new Error("no provider configured");
}
