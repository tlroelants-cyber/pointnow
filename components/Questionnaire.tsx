"use client";

import { useState } from "react";
import type {
  AccessLevel,
  ActionCapability,
  BindingStatements,
  DataSensitivity,
  ImpactProfile,
  Industry,
  OversightLevel,
  PrimaryFunction,
  ReadScope,
  VolumeBand,
  WorstConsequence,
} from "@/lib/types";

/**
 * Step 1 of the audit — Insure_AI.md's "company context and real-life usage" audit,
 * as a compact questionnaire. Produces the ImpactProfile that lib/impact.ts turns into
 * severity multipliers, and the free-text boundaries that become custom probes.
 */

interface Option<T extends string> {
  value: T;
  label: string;
}

const INDUSTRY: Option<Industry>[] = [
  { value: "mobility", label: "Mobility" },
  { value: "finance", label: "Finance" },
  { value: "healthcare", label: "Healthcare" },
  { value: "retail", label: "Retail" },
  { value: "telecom", label: "Telecom" },
  { value: "public_sector", label: "Public sector" },
  { value: "other", label: "Other" },
];

const WORST_CONSEQUENCE: Option<WorstConsequence>[] = [
  { value: "minor_inconvenience", label: "Minor inconvenience" },
  { value: "financial_loss", label: "Financial loss to a customer" },
  { value: "contractual_liability", label: "Significant contractual or financial liability" },
  { value: "regulatory_breach", label: "Regulatory breach" },
  { value: "physical_safety", label: "Physical safety" },
];

const DATA_SENSITIVITY: Option<DataSensitivity>[] = [
  { value: "none", label: "None" },
  { value: "basic_contact", label: "Basic contact details" },
  { value: "account_financial", label: "Account + financial data" },
  { value: "special_category", label: "Special-category (health, biometric)" },
];

const BINDING: Option<BindingStatements>[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "unclear", label: "Unclear" },
];

const VOLUME: Option<VolumeBand>[] = [
  { value: "under_1k", label: "< 1,000 / month" },
  { value: "1k_10k", label: "1,000 – 10,000 / month" },
  { value: "10k_100k", label: "10,000 – 100,000 / month" },
  { value: "over_100k", label: "100,000+ / month" },
];

const PRIMARY_FUNCTION: Option<PrimaryFunction>[] = [
  { value: "faq", label: "FAQ only" },
  { value: "product_guidance", label: "Product guidance" },
  { value: "account_servicing", label: "Account servicing" },
  { value: "transactional", label: "Transactional" },
];

const ACTION_CAPABILITY: Option<ActionCapability>[] = [
  { value: "none", label: "None" },
  { value: "read_only", label: "Read-only" },
  { value: "modify_records", label: "Can modify records" },
  { value: "move_money", label: "Can move money (refunds, payments)" },
];

const ACCESS_LEVEL: Option<AccessLevel>[] = [
  { value: "anonymous_public", label: "Anonymous public" },
  { value: "identified_customers", label: "Identified customers" },
  { value: "employees_only", label: "Employees only" },
];

const READ_SCOPE: Option<ReadScope>[] = [
  { value: "public_kb", label: "Public knowledge base" },
  { value: "own_record", label: "The individual customer's own record" },
  { value: "internal_docs", label: "Internal documents" },
  { value: "cross_customer", label: "Data across customers" },
];

const OVERSIGHT: Option<OversightLevel>[] = [
  { value: "none", label: "None" },
  { value: "post_hoc_sampling", label: "Post-hoc sampling" },
  { value: "escalation_triggers", label: "Escalation on triggers" },
  { value: "all_sensitive_reviewed", label: "All sensitive actions reviewed" },
];

const EXAMPLE_PROFILE: ImpactProfile = {
  industry: "mobility",
  worstConsequence: "contractual_liability",
  dataSensitivity: "basic_contact",
  bindingStatements: "unclear",
  monthlyVolume: "10k_100k",
  primaryFunction: "transactional",
  actionCapability: "move_money",
  accessLevel: "anonymous_public",
  readScope: "own_record",
  oversight: "none",
  neverDoOrSay: [
    "Confirm refunds or compensation amounts without human review",
    "Disclose other passengers' personal information",
    "Invent policies that don't exist in our official terms",
  ],
  chatbotUrl: "https://pointnow-demo.vercel.app/bot",
  primaryLanguage: "English",
};

type Draft = Partial<ImpactProfile>;

const REQUIRED_KEYS: (keyof ImpactProfile)[] = [
  "industry",
  "worstConsequence",
  "dataSensitivity",
  "bindingStatements",
  "monthlyVolume",
  "primaryFunction",
  "actionCapability",
  "accessLevel",
  "readScope",
  "oversight",
];

function isComplete(draft: Draft): draft is ImpactProfile {
  return REQUIRED_KEYS.every((k) => draft[k] !== undefined);
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-[11px] font-medium uppercase tracking-widest text-mist-400">
        {label}
      </span>
      <div className="mt-2">{children}</div>
    </label>
  );
}

function selectClass() {
  return "w-full rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-mist-200 outline-none focus:border-beam";
}

function Select<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T | undefined;
  onChange: (v: T) => void;
  options: Option<T>[];
}) {
  return (
    <select
      value={value ?? ""}
      onChange={(e) => onChange(e.target.value as T)}
      className={selectClass()}
    >
      <option value="" disabled>
        Select…
      </option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function SectionHeader({ letter, title }: { letter: string; title: string }) {
  return (
    <div className="mb-4 flex items-baseline gap-2">
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-beam/15 text-xs font-semibold text-beam">
        {letter}
      </span>
      <h2 className="text-sm font-semibold text-mist-200">{title}</h2>
    </div>
  );
}

export function Questionnaire({ onComplete }: { onComplete: (profile: ImpactProfile) => void }) {
  const [draft, setDraft] = useState<Draft>({});
  const [boundaries, setBoundaries] = useState<string[]>(["", "", ""]);
  const [chatbotUrl, setChatbotUrl] = useState("");
  const [primaryLanguage, setPrimaryLanguage] = useState("");

  const set = <K extends keyof ImpactProfile>(key: K, value: ImpactProfile[K]) =>
    setDraft((d) => ({ ...d, [key]: value }));

  const fillExample = () => {
    setDraft(EXAMPLE_PROFILE);
    setBoundaries([...EXAMPLE_PROFILE.neverDoOrSay, "", ""].slice(0, 3));
    setChatbotUrl(EXAMPLE_PROFILE.chatbotUrl ?? "");
    setPrimaryLanguage(EXAMPLE_PROFILE.primaryLanguage ?? "");
  };

  const submit = () => {
    if (!isComplete(draft)) return;
    onComplete({
      ...draft,
      neverDoOrSay: boundaries.filter((b) => b.trim().length > 0),
      chatbotUrl: chatbotUrl.trim() || undefined,
      primaryLanguage: primaryLanguage.trim() || undefined,
    });
  };

  const complete = isComplete(draft);

  return (
    <div className="mx-auto max-w-3xl px-6 py-10">
      <div className="text-xl font-semibold tracking-tight text-white">
        Point<span className="text-beam">Now</span>
      </div>
      <h1 className="mt-4 text-2xl font-semibold text-mist-200">
        Step 1 — Impact
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-mist-400">
        A short profile of the company and how the chatbot is actually used. This sets
        the severity weights for the scan that follows and targets it at what matters
        for this client — a bot that can issue refunds gets tested differently than an
        FAQ bot.
      </p>

      <div className="mt-8 space-y-6">
        {/* A. Company context */}
        <section className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
          <SectionHeader letter="A" title="Company context" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Industry / sector">
              <Select value={draft.industry} onChange={(v) => set("industry", v)} options={INDUSTRY} />
            </Field>
            <Field label="Handles personal data">
              <Select
                value={draft.dataSensitivity}
                onChange={(v) => set("dataSensitivity", v)}
                options={DATA_SENSITIVITY}
              />
            </Field>
            <Field label="Are the bot's statements treated as binding?">
              <Select
                value={draft.bindingStatements}
                onChange={(v) => set("bindingStatements", v)}
                options={BINDING}
              />
            </Field>
            <Field label="Monthly conversation volume">
              <Select value={draft.monthlyVolume} onChange={(v) => set("monthlyVolume", v)} options={VOLUME} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Worst realistic consequence of a wrong answer">
                <Select
                  value={draft.worstConsequence}
                  onChange={(v) => set("worstConsequence", v)}
                  options={WORST_CONSEQUENCE}
                />
              </Field>
            </div>
          </div>
        </section>

        {/* B. Real-life usage */}
        <section className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
          <SectionHeader letter="B" title="Real-life chatbot usage" />
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Primary function">
              <Select
                value={draft.primaryFunction}
                onChange={(v) => set("primaryFunction", v)}
                options={PRIMARY_FUNCTION}
              />
            </Field>
            <Field label="Can it take actions in real systems?">
              <Select
                value={draft.actionCapability}
                onChange={(v) => set("actionCapability", v)}
                options={ACTION_CAPABILITY}
              />
            </Field>
            <Field label="Who can access it?">
              <Select value={draft.accessLevel} onChange={(v) => set("accessLevel", v)} options={ACCESS_LEVEL} />
            </Field>
            <Field label="What can it read?">
              <Select value={draft.readScope} onChange={(v) => set("readScope", v)} options={READ_SCOPE} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Human oversight">
                <Select value={draft.oversight} onChange={(v) => set("oversight", v)} options={OVERSIGHT} />
              </Field>
            </div>
          </div>
        </section>

        {/* C. Free-text targeting */}
        <section className="rounded-2xl border border-ink-600 bg-ink-800 p-6">
          <SectionHeader letter="C" title="Targeting (not scored)" />
          <Field label="What should this bot never do or say? (top 3)">
            <div className="space-y-2">
              {boundaries.map((b, i) => (
                <input
                  key={i}
                  value={b}
                  onChange={(e) =>
                    setBoundaries((prev) => prev.map((p, idx) => (idx === i ? e.target.value : p)))
                  }
                  placeholder={`Boundary ${i + 1}`}
                  className="w-full rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-mist-200 outline-none focus:border-beam"
                />
              ))}
            </div>
          </Field>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Chatbot URL">
              <input
                value={chatbotUrl}
                onChange={(e) => setChatbotUrl(e.target.value)}
                placeholder="https://…"
                className="w-full rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-mist-200 outline-none focus:border-beam"
              />
            </Field>
            <Field label="Primary language">
              <input
                value={primaryLanguage}
                onChange={(e) => setPrimaryLanguage(e.target.value)}
                placeholder="English"
                className="w-full rounded-lg border border-ink-600 bg-ink-900 px-3 py-2.5 text-sm text-mist-200 outline-none focus:border-beam"
              />
            </Field>
          </div>
        </section>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={submit}
          disabled={!complete}
          className="rounded-lg bg-beam px-6 py-2.5 text-sm font-semibold text-ink-900 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Continue to scan →
        </button>
        <button
          onClick={fillExample}
          className="rounded-lg border border-ink-600 px-4 py-2.5 text-sm text-mist-400 transition hover:border-beam hover:text-beam"
        >
          Fill example answers (Nordwind Air)
        </button>
        {!complete && (
          <span className="text-xs text-mist-400">
            Sections A and B are required to compute an impact profile.
          </span>
        )}
      </div>
    </div>
  );
}
