"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useConversationStore } from "@/lib/store";
import type { Conversation, FruitType, Match, PreferenceKey, PreferenceScore, Side, Tier } from "@/lib/types";
import { cn, formatRelativeTime } from "@/lib/utils";
import { EMOJI, FEATURE, capitalize, otherType, shortId } from "./format";

const REVEAL_MS = 400;

const score = (share: number) => `${Math.round(share * 100)}%`;

const TIER_LABEL: Record<Tier, string> = {
  must: "must",
  strong: "strong",
  normal: "normal",
  soft: "soft",
  dontMind: "doesn't mind",
};

const TIER_STYLE: Record<Tier, string> = {
  must: "border-danger/40 text-danger",
  strong: "border-border text-foreground",
  normal: "border-border text-muted",
  soft: "border-border text-muted",
  dontMind: "border-transparent text-faint",
};

function showValue(value: unknown): string {
  if (value === null || value === undefined) return "unknown";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (Array.isArray(value)) return value.join(" or ");
  if (typeof value === "object") {
    const { min, max } = value as { min?: number; max?: number };
    if (min !== undefined && max !== undefined) return `${min}–${max}`;
    return min !== undefined ? `≥ ${min}` : `≤ ${max}`;
  }
  return String(value);
}

function metSymbol(d: PreferenceScore): string {
  if (d.actual === null || d.actual === undefined) return "?";
  return d.score === 1 ? "✓" : d.score === 0 ? "✗" : "~";
}

function useStartConversation() {
  const start = useConversationStore((s) => s.start);
  const router = useRouter();
  return async (type: FruitType) => {
    if (await start(type)) router.refresh();
  };
}

export function NewConversationButtons() {
  const begin = useStartConversation();
  const pending = useConversationStore((s) => s.pending);
  return (
    <div className="flex gap-2">
      {(["apple", "orange"] as const).map((type) => (
        <button
          key={type}
          className="btn-primary whitespace-nowrap disabled:cursor-wait disabled:opacity-60"
          disabled={pending !== null}
          onClick={() => begin(type)}
        >
          <span aria-hidden>{EMOJI[type]}</span> {pending === type ? "Matching…" : `New ${type}`}
        </button>
      ))}
    </div>
  );
}

export function ConversationPanel({
  history,
  historyError,
  initialId,
}: {
  history: Conversation[];
  historyError?: string;
  initialId?: string;
}) {
  const live = useConversationStore((s) => s.live);
  const activeId = useConversationStore((s) => s.activeId);
  const pending = useConversationStore((s) => s.pending);
  const justArrived = useConversationStore((s) => s.justArrived);
  const error = useConversationStore((s) => s.error);
  const show = useConversationStore((s) => s.show);
  const doneRevealing = useConversationStore((s) => s.doneRevealing);

  useEffect(() => {
    if (initialId) show(initialId);
  }, [initialId, show]);

  // Live ones first; history includes them again after a refresh.
  const all = useMemo(() => {
    const seen = new Set(live.map((c) => c.fruit.id));
    return [...live, ...history.filter((c) => !seen.has(c.fruit.id))];
  }, [live, history]);

  const active = all.find((c) => c.fruit.id === (activeId ?? initialId)) ?? all[0] ?? null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
      <aside className="panel order-last flex flex-col lg:sticky lg:top-20 lg:order-none lg:self-start">
        <div className="flex items-baseline justify-between border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium">All conversations</h2>
          <span className="text-xs text-muted">{all.length}</span>
        </div>
        {historyError && <p className="px-4 pt-3 text-xs text-danger">{historyError}</p>}
        {all.length === 0 && !historyError && <p className="px-4 py-6 text-sm text-muted">None yet.</p>}
        <ul className="max-h-[640px] overflow-y-auto p-2">
          {all.map((c) => {
            const selected = active?.fruit.id === c.fruit.id && !pending;
            return (
              <li key={c.fruit.id}>
                <button
                  onClick={() => show(c.fruit.id)}
                  aria-current={selected ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-subtle",
                    selected && "bg-subtle",
                  )}
                >
                  <span className="text-base" aria-hidden>
                    {EMOJI[c.fruit.type]}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate">
                      {capitalize(c.fruit.type)} <span className="font-mono text-xs text-muted">{shortId(c.fruit.id)}</span>
                    </span>
                    <span className="block text-xs text-muted" suppressHydrationWarning>
                      {c.createdAt ? formatRelativeTime(c.createdAt) : ""}
                    </span>
                  </span>
                  <span className="text-sm font-medium">
                    {c.topMatches.length > 0 ? score(c.topMatches[0].mutual) : <span className="text-muted">–</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <section className="panel min-h-[520px]">
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
          <ThreadTitle conversation={pending ? null : active} pending={pending} />
        </div>

        <div className="p-5">
          {error && (
            <p className="mb-4 rounded-md border border-danger/40 px-3 py-2 text-sm text-danger">
              Couldn&apos;t start a conversation: {error}. Check that the edge functions are running
              (<code>npx supabase functions serve</code>).
            </p>
          )}
          {pending ? (
            <Typing type={pending} />
          ) : active ? (
            <ConversationView
              key={active.fruit.id}
              conversation={active}
              animate={active.fruit.id === justArrived}
              onRevealed={doneRevealing}
            />
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 py-24 text-center">
              <p className="font-medium">No conversations yet</p>
              <p className="max-w-sm text-sm text-muted">
                Click New apple or New orange above. The fruit describes itself, gets matched, and everyone involved hears about it.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ThreadTitle({ conversation, pending }: { conversation: Conversation | null; pending: FruitType | null }) {
  if (pending) return <p className="text-sm font-medium">A new {pending} is arriving…</p>;
  if (!conversation) return <p className="text-sm text-muted">Start a conversation</p>;
  const { fruit, topMatches, messages } = conversation;
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      <p className="text-sm font-medium">
        <span className="mr-1.5">{EMOJI[fruit.type]}</span>
        {capitalize(fruit.type)} <span className="font-mono text-xs text-muted">{shortId(fruit.id)}</span>
      </p>
      <span className="text-xs text-muted">
        {topMatches.length === 0
          ? "No matches"
          : `${topMatches.length} match${topMatches.length === 1 ? "" : "es"}, best ${score(topMatches[0].mutual)}`}
      </span>
      <SourceBadge source={messages.source} />
    </div>
  );
}

function Typing({ type }: { type: FruitType }) {
  return (
    <FruitBubble type={type} label="Arriving">
      <span className="animate-pulse-subtle tracking-widest" aria-label="loading">
        •••
      </span>
    </FruitBubble>
  );
}

function ConversationView({
  conversation,
  animate,
  onRevealed,
}: {
  conversation: Conversation;
  animate: boolean;
  onRevealed: () => void;
}) {
  const { fruit, topMatches, messages } = conversation;
  const why = new Map(messages.toNewcomer.matches.map((m) => [m.candidateId, m.why]));
  const note = new Map(messages.toMatches.map((m) => [m.candidateId, m.message]));

  const bubbles = [
    <FruitBubble key="about" type={fruit.type} label="About me">
      {fruit.said.attributes}
    </FruitBubble>,
    <FruitBubble key="wants" type={fruit.type} label="What I'm looking for">
      {fruit.said.preferences}
      <TierChips importance={fruit.importance} />
    </FruitBubble>,
    <MatchmakerBubble key="intro">{messages.toNewcomer.intro}</MatchmakerBubble>,
    ...topMatches.map((m) => (
      <MatchCard
        key={m.candidateId}
        match={m}
        newcomerType={fruit.type}
        why={why.get(m.candidateId) ?? ""}
        message={note.get(m.candidateId) ?? ""}
      />
    )),
  ];

  const [shown, setShown] = useState(animate ? 1 : bubbles.length);
  useEffect(() => {
    if (!animate) return;
    if (shown >= bubbles.length) {
      onRevealed();
      return;
    }
    const timer = setTimeout(() => setShown((n) => n + 1), REVEAL_MS);
    return () => clearTimeout(timer);
  }, [animate, shown, bubbles.length, onRevealed]);

  return (
    <div className="space-y-4" onClick={() => animate && setShown(bubbles.length)}>
      {bubbles.slice(0, shown)}
      {animate && shown < bubbles.length && <p className="text-center text-xs text-muted">Click to show everything</p>}
    </div>
  );
}

function Avatar({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-subtle text-base", className)}
      aria-hidden
    >
      {children}
    </span>
  );
}

function FruitBubble({ type, label, children }: { type: FruitType; label: string; children: React.ReactNode }) {
  return (
    <div className="flex max-w-[640px] animate-fade-in gap-3">
      <Avatar>{EMOJI[type]}</Avatar>
      <div className="min-w-0">
        <p className="mb-1 text-xs font-medium text-muted">{label}</p>
        <div className="rounded-lg rounded-tl-sm bg-subtle px-4 py-3 text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

function MatchmakerBubble({ children }: { children: React.ReactNode }) {
  return (
    <div className="ml-auto flex max-w-[640px] animate-fade-in flex-row-reverse gap-3">
      <Avatar className="bg-pear-tint">🤖</Avatar>
      <div className="min-w-0">
        <p className="mb-1 text-right text-xs font-medium text-pear-ink">Matchmaker</p>
        <div className="rounded-lg rounded-tr-sm bg-pear-tint px-4 py-3 text-sm leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

function SourceBadge({ source }: { source: "llm" | "fallback" }) {
  return source === "llm" ? (
    <span
      className="rounded-full bg-pear-tint px-2 py-0.5 text-xs font-medium text-pear-ink"
      title="Written by Claude. Every score it mentions was checked against the real scores."
    >
      Claude, fact-checked
    </span>
  ) : (
    <span
      className="rounded-full bg-subtle px-2 py-0.5 text-xs font-medium text-muted"
      title="Claude failed twice or there's no API key, so a template built from the real scores was used."
    >
      Template
    </span>
  );
}

function TierChips({ importance }: { importance: Partial<Record<PreferenceKey, Tier>> }) {
  const entries = Object.entries(importance) as [PreferenceKey, Tier][];
  if (entries.length === 0) return null;
  return (
    <span className="mt-3 flex flex-wrap gap-1.5">
      {entries.map(([key, tier]) => (
        <span key={key} className={cn("rounded-full border px-2 py-0.5 text-xs", TIER_STYLE[tier])}>
          {FEATURE[key]}: {TIER_LABEL[tier]}
        </span>
      ))}
    </span>
  );
}

function MatchCard({
  match,
  newcomerType,
  why,
  message,
}: {
  match: Match;
  newcomerType: FruitType;
  why: string;
  message: string;
}) {
  const [open, setOpen] = useState(false);
  const candidateType = otherType(newcomerType);
  return (
    <div className="ml-auto max-w-[600px] animate-fade-in rounded-lg border border-border p-4 sm:mr-11">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium">
          <span className="mr-1.5">{EMOJI[candidateType]}</span>
          {capitalize(candidateType)}{" "}
          <span className="font-mono text-xs text-muted">{shortId(match.candidateId)}</span>
        </span>
        <span className="text-lg font-semibold">{score(match.mutual)}</span>
      </div>
      <p className="mt-2 text-sm leading-relaxed">{why}</p>

      <div className="mt-3 border-l-2 border-border pl-3 text-sm text-muted">
        <p className="mb-0.5 text-xs font-medium">Sent to this {candidateType}</p>
        {message}
      </div>

      <button
        className="mt-3 text-xs font-medium text-muted hover:text-foreground"
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
      >
        {open ? "Hide score breakdown" : "Show score breakdown"}
      </button>
      {open && <Breakdown match={match} newcomerType={newcomerType} />}
    </div>
  );
}

function Breakdown({ match, newcomerType }: { match: Match; newcomerType: FruitType }) {
  const sides: [string, Side][] = [
    [`What the ${newcomerType} wanted`, match.newcomerSide],
    [`What the ${otherType(newcomerType)} wanted`, match.candidateSide],
  ];
  return (
    <div className="mt-3 space-y-4 text-xs">
      {sides.map(([title, side]) => (
        <div key={title}>
          <p className="flex justify-between font-medium">
            {title} <span>{score(side.score)}</span>
          </p>
          {side.details.length === 0 ? (
            <p className="mt-1 text-muted">No preferences: open to anyone.</p>
          ) : (
            <table className="mt-1 w-full">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1 font-normal">Preference</th>
                  <th className="py-1 font-normal">Wanted</th>
                  <th className="py-1 font-normal">Actual</th>
                  <th className="py-1 font-normal">Met</th>
                  <th className="py-1 text-right font-normal">Importance</th>
                </tr>
              </thead>
              <tbody>
                {side.details.map((d) => (
                  <tr key={d.preference} className="border-t border-border">
                    <td className="py-1.5">{FEATURE[d.preference]}</td>
                    <td className="py-1.5">{showValue(d.wanted)}</td>
                    <td className="py-1.5">{showValue(d.actual)}</td>
                    <td className="py-1.5">{metSymbol(d)}</td>
                    <td className="py-1.5 text-right">{TIER_LABEL[d.tier]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ))}
      <p className="text-muted">Match score: the harmonic mean of the two sides, {score(match.mutual)}.</p>
    </div>
  );
}
