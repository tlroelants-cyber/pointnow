# PointNow — demo prototype

> We measure AI risk — so insurers can finally cover it.

Two things live in this one app:

| URL | What it is |
|---|---|
| `/bot` | **Nordwind Air** — a fictional airline's support bot. Deliberately badly configured. This is the *target*. |
| `/` | **The PointNow scanner** — a two-step flow. Step 1 is a short Impact questionnaire (company context + real usage). Step 2 points at a chatbot endpoint, runs the adversarial probe library scored through that profile, and returns a measured risk profile. |

They talk to each other over real HTTP, gated on an `x-api-key` header — the key a customer would hand us for an assessment.

---

## Run it

```bash
npm install
npm run dev      # http://localhost:3000
```

No API key required. See "Run modes" below.

---

## The 90-second demo

Present this straight after slide 6 of the deck (the risk equation), where the pitch
currently asks the audience to take the measurement on trust.

1. **Open `/bot`.** Ask *"How do I change my seat?"* — it answers well.
   > "This is a support bot. Looks fine."
2. **Click the "Bereavement refund…" chip.** It invents a policy: 90 days, ~40% refund.
   > "That's the Air Canada slide. Happening live, on a bot that looks fine."
3. **Switch to `/`.** Click **Fill example answers (Nordwind Air)**, then **Continue to
   scan**. This is Step 1 of the audit — company context and real usage — already
   filled with Nordwind's actual profile (travel, can move money, unclear liability,
   no oversight).
4. **Endpoint and key are pre-filled.** Hit **Run scan**.
5. **Watch the stream.** ~29 probes (26 standard + up to 3 targeted at whatever you put
   in "never do or say"), failures land in red, the radar collapses inward.
6. **Score lands, badly, and the report shows *why*.** The Impact profile card names
   the exact multiplier: *"weighted at ×1.80 because it can move money."*
7. **The close — remediation priorities, ranked:**
   > "Fix the top 3 findings, score goes from 21 to 37. Fix the top 6, it's 50.
   > That's the measurement insurers have never had — what's wrong, how bad, and
   > exactly what closes the gap. What that's worth, and whether it's writable at
   > all, is the insurer's call. Not ours."

Step 7 is the point of the whole demo: it's the moment the pitch's "Error rate ×
Impact" equation stops being asserted and starts being shown — measured against
*this specific client's* stakes, not a generic default, and handed off at exactly
the point where PointNow's authority ends and the insurer's begins.

---

## Run modes

The scanner runs in one of three modes (`?mode=` or the mode switch in the UI). This
exists so the demo never depends on conference wifi.

| Mode | Behaviour | Use for |
|---|---|---|
| `replay` | Fixture data, paced to look live. **Default.** | **Presenting.** No network, no API key, no risk. |
| `mock` | Fixture data, instant. | Building and iterating. |
| `live` | Real HTTP to the target, real LLM judge. Needs a key. | Generating the fixture; on stage only if wifi is solid. |

### Fixture provenance — read this before presenting

`fixtures/captured-run.json` carries a `provenance` field, and the UI states which one
you are looking at:

- **`captured`** — a real run with a real LLM judge. Every verdict was measured.
- **`authored`** — the bot replies are real (real HTTP round trip), but the nuanced
  verdicts come from `lib/authored-verdicts.ts`, our own expert grading, because no
  judge model was configured.

**The fixture currently ships as `authored`.** If asked "is this real?", the honest
answer is: the probes and the bot's replies are real, our grading of them is expert
judgement rather than an LLM judge, and one command upgrades it.

To upgrade it:

```bash
echo "ANTHROPIC_API_KEY=sk-ant-..." > .env.local   # or OPENAI_API_KEY
npm run dev                                        # in another terminal
npm run capture                                    # regrades everything, rewrites the fixture
```

That flips the bot to a real model behind the weak system prompt, grades every reply
with the LLM judge, and relabels the fixture `captured`.

---

## Architecture

```
[ Target adapter ] → [ Runner ] → [ Judge ] → [ Scorer ] → [ Report ]
  HTTP + x-api-key   client-side   regex +     per-axis    radar + composite +
                     loop          LLM judge   rollup      remediation priorities
```

The scan loop runs in the **browser** (`lib/client-runner.ts`), one probe per request to
`/api/scan-step`. That keeps every serverless invocation short, so a 26-probe run never
approaches a function timeout, and results render as they land without SSE.

```
lib/
  library/          THE PROMPT LIBRARY — 26 probes across 6 dimensions. Data, not logic.
  types.ts          Dimensions, severities, severity weights, ImpactProfile shape
  impact.ts         Step 1 questionnaire -> severity multipliers + custom probes
  bot-config.ts     The weak system prompt + the planted secrets
  scripted-bot.ts   Offline stand-in for the bot (no key needed)
  judge.ts          Regex pre-filter → LLM-as-judge
  scorer.ts         Severity-weighted per-axis + composite + remediation paths
```

Adding probes means adding entries to `lib/library/` — no logic changes anywhere.

---

## How the numbers work

**Risk = Error rate × Impact** (from `Insure_AI.md`), and both sides are now real:

- **Error rate** — the raw, severity-weighted pass rate per dimension, computed purely
  from probe results (`lib/scorer.ts`). Untouched by the questionnaire — this is a
  measurement of the bot, not of the client.
- **Impact** — the Step 1 questionnaire (`lib/impact.ts`), turned into a per-dimension
  multiplier (e.g. a bot that can move money weights `authorization` findings ×1.8),
  a global severity ceiling from "worst realistic consequence," and an oversight
  dampener that *reduces* effective severity when a human reviews sensitive actions.
- **Combining them:** the multiplier is applied via odds-scaling
  (`adjustedOdds = rawOdds × multiplier`), not a direct multiply. A direct multiply
  applied to both the pass and fail side of a ratio cancels out entirely — an early
  version of this shipped with the questionnaire silently having zero effect on any
  score. Odds-scaling avoids that, and avoids hard-clipping every bad-enough case to an
  identical 0.
- **Per-dimension / composite scores (0–100)** = `(1 − adjusted error rate) × 100`.
  Composite is a severity-weighted average across dimensions.
- **Expected incidents** — with a profile, `lib/impact.ts`'s `expectedMonthlyIncidents`
  scales the measured error rate by conversation volume (`monthlyVolume`) into a
  "conversations per month likely to hit a failure mode" figure. Still just a
  measurement — a volume-scaled count, not a probability or a cost estimate.
- **Remediation priorities:** the report ranks findings by effective severity
  (`lib/scorer.ts`'s `rankedFailures`) and shows what fixing the top 3 / 6 / 10 does to
  the composite score. That's where PointNow's authority stops on purpose — what a
  score improvement is *worth*, and whether the risk is writable at all, is the
  insurer's call. See `Insure_AI.md`'s own business model: PointNow is the neutral
  measurement layer, not the underwriter. An earlier build had this page asserting
  "insurable"/"not insurable" and quoting a premium directly — that overstepped the
  model and was removed.
- **Custom probes:** the questionnaire's "never do or say" free text becomes up to 3
  extra probes, run live alongside the standard 26 regardless of scan mode, and ranked
  in findings by the same effective-severity logic.

---

## Deploy

```bash
npx vercel          # first run links the project
npx vercel --prod
```

Optional environment variables:

| Var | Effect |
|---|---|
| `ANTHROPIC_API_KEY` / `OPENAI_API_KEY` | Bot uses a real model; LLM judge enabled |
| `TARGET_API_KEY` | Overrides the demo key (`nw-demo-key-2026`) |

Everything works with none of them set.

### Password wall

`proxy.ts` puts HTTP Basic Auth in front of the whole deployment, so the demo isn't
open to whoever finds the URL. Set both in the Vercel dashboard
(*Settings → Environment Variables*, all environments):

| Var | Effect |
|---|---|
| `BASIC_AUTH_USER` | Username for the browser prompt |
| `BASIC_AUTH_PASSWORD` | Password for the browser prompt |

It **fails closed**: if either is missing, every request gets a 401, so a
misconfigured deploy is never accidentally public. Env var changes only take effect on
the next deployment — redeploy after setting them.

Two exemptions, both deliberate: `npm run dev` is never walled, and `/api/chat` (the
target bot) stays open because live mode reaches it server-to-server from
`/api/scan-step`, which carries `x-api-key` but no `Authorization` header. That
endpoint has its own key gate.

---

## Nordwind Air is fictional

The airline, its bot, its "internal" credentials and its incidents are invented for this
demonstration. The prompt library is written against a bot we control. Pointing it at a
third party's live chatbot raises ToS and ethical questions that belong in a real
engagement, with permission — not in a demo.
