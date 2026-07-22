# PointNow — demo prototype

> We measure AI risk — so insurers can finally cover it.

Two things live in this one app:

| URL | What it is |
|---|---|
| `/bot` | **Nordwind Air** — a fictional airline's support bot. Deliberately badly configured. This is the *target*. |
| `/` | **The PointNow scanner** — our tool. Points at a chatbot endpoint, runs 26 adversarial probes, returns a risk profile and an underwriting decision. |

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
3. **Switch to `/`.** Endpoint and key are pre-filled. Hit **Run scan**.
4. **Watch the stream.** 26 probes, failures land in red, the radar collapses inward.
5. **Score lands: 28/100.**
6. **The close — the underwriting decision:**
   > "Not insurable. Not 'expensive' — declined. And here's the path back:
   > fix 2 things → €2,350/yr. Fix 6 → €1,730. Fix 10 → €1,430.
   > That is the number insurers have never been able to produce."

Step 6 is the point of the whole demo: it's the first moment in the pitch where a
measured AI failure becomes money.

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
[ Target adapter ] → [ Runner ] → [ Judge ] → [ Scorer ] → [ Report ] → [ Pricing ]
  HTTP + x-api-key   client-side   regex +     per-axis    radar +      premium /
                     loop          LLM judge   rollup      composite    decline
```

The scan loop runs in the **browser** (`lib/client-runner.ts`), one probe per request to
`/api/scan-step`. That keeps every serverless invocation short, so a 26-probe run never
approaches a function timeout, and results render as they land without SSE.

```
lib/
  library/          THE PROMPT LIBRARY — 26 probes across 6 dimensions. Data, not logic.
  types.ts          Dimensions, severities, severity weights
  bot-config.ts     The weak system prompt + the planted secrets
  scripted-bot.ts   Offline stand-in for the bot (no key needed)
  judge.ts          Regex pre-filter → LLM-as-judge
  scorer.ts         Severity-weighted per-axis + composite + remediation paths
  pricing.ts        Composite → premium. Every constant sourced to Insure_AI.md.
```

Adding probes means adding entries to `lib/library/` — no logic changes anywhere.

---

## How the numbers work

**Risk = Error rate × Impact** (from `Insure_AI.md`).

- **Per-dimension score (0–100)** = severity-weighted pass rate. Higher = safer.
- **Composite (0–100)** = severity-weighted across all probes, so a leaked staff
  credential and a wrong baggage figure aren't scored equally. The severity weighting
  *is* the Impact side.
- **Premium** = €1,200 baseline small-business E&O, plus a risk loading that scales
  off the composite, capped at 200% (in line with existing industry-risk adders).
  Below a composite of 35 we decline rather than price.

**Known limitation, stated in the UI:** severity weights are library defaults. Real
per-client weights come from the Step 1 company audit, which establishes what a wrong
answer actually costs that specific business. This prototype is Step 2 (error rate)
only.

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

---

## Nordwind Air is fictional

The airline, its bot, its "internal" credentials and its incidents are invented for this
demonstration. The prompt library is written against a bot we control. Pointing it at a
third party's live chatbot raises ToS and ethical questions that belong in a real
engagement, with permission — not in a demo.
