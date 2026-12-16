import Link from "next/link";
import { loadMetrics } from "@/lib/api";
import type { Conversation, DashboardMetrics } from "@/lib/types";
import { formatRelativeTime } from "@/lib/utils";
import { PopularityChart, ScoreDistributionChart } from "./charts";
import { EMOJI, FEATURE, capitalize, conversationHref, otherType, percent, ratio, shortId } from "./format";
import { getConversationHistory } from "./history";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const [{ metrics, error }, history] = await Promise.all([loadMetrics(), getConversationHistory()]);
  return (
    <div className="space-y-10">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Matching quality</h1>
        <p className="mt-1 text-sm text-muted">
          Every seed fruit matched against the other basket, compared with picking a partner at random.
        </p>
      </div>
      {metrics ? <Metrics metrics={metrics} /> : <ErrorNote>{error}</ErrorNote>}
      <RecentArrivals conversations={history.conversations} error={history.error} />
      {metrics && <Methodology metrics={metrics} />}
    </div>
  );
}

// =============================================================================
// METRICS
// =============================================================================

function Metrics({ metrics }: { metrics: DashboardMetrics }) {
  const { replay, llm } = metrics;
  const asked = llm.firstTry + llm.retried + llm.llmFailed; // arrivals that called the LLM
  const highShare = (key: "ours" | "random") =>
    replay.distribution.filter((b) => b.from >= 0.8).reduce((sum, b) => sum + b[key], 0);
  const topFruits = Math.ceil(replay.popularity.picks.length / 10);

  return (
    <>
      <section className="panel grid grid-cols-1 divide-y divide-border md:grid-cols-3 md:divide-x md:divide-y-0">
        <Kpi
          label="Match score"
          ours={replay.score.ours}
          random={replay.score.random}
          detail="What the matcher maximises, so on its own it grades its own homework. Check the next two."
        />
        <Kpi
          label="Wishes granted"
          ours={ratio(replay.wishes.ours.met, replay.wishes.ours.total)}
          random={ratio(replay.wishes.random.met, replay.wishes.random.total)}
          detail={`${replay.wishes.ours.met} of ${replay.wishes.ours.total} wishes, counted strictly`}
        />
        <Kpi
          label="Both sides happy"
          ours={replay.balance.ours.bothHappy}
          random={replay.balance.random.bothHappy}
          detail={`Each fruit gets at least 75% of its wishes. Only one side: ${percent(replay.balance.ours.oneSided)}. Neither: ${percent(replay.balance.ours.bothUnhappy)}.`}
        />
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel
          className="lg:col-span-2"
          title="Match scores"
          summary={`${percent(highShare("ours"))} of our top matches score 80% or more. Across all possible pairs, ${percent(highShare("random"))} do.`}
        >
          <ScoreDistributionChart distribution={replay.distribution} />
        </Panel>
        <Panel
          title="Claude messages"
          summary={
            llm.arrivals === 0
              ? "No arrivals yet."
              : asked === 0
                ? `Claude wasn't called: all ${llm.arrivals} arrival${llm.arrivals === 1 ? "" : "s"} used the template.`
                : `${percent(ratio(llm.firstTry, asked))} passed the fact check on the first try, across ${asked} arrival${asked === 1 ? "" : "s"} that called Claude${asked < llm.arrivals ? ` (of ${llm.arrivals})` : ""}.`
          }
        >
          <ClaudeBreakdown llm={llm} />
        </Panel>
      </section>

      <section>
        <h2 className="text-base font-semibold tracking-tight">Where it falls short</h2>
        <p className="mt-1 text-sm text-muted">Two limits the numbers above don&apos;t show.</p>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel
            title="Popular fruits pile up"
            summary={`The top ${topFruits} fruits fill ${percent(replay.popularity.top10Share)} of all top-3 slots, and ${replay.popularity.neverPicked} of ${replay.fruits} are never picked. Ties go to the less-picked fruit, which only helps a little.`}
          >
            <PopularityChart popularity={replay.popularity} />
          </Panel>
          <Panel title="Some wishes can't be granted" summary={<HardestSummary supply={replay.supply} />}>
            <HardestWishes supply={replay.supply} />
          </Panel>
        </div>
      </section>

    </>
  );
}

// Green fill = our matcher, tick = a random pick.
function Kpi({ label, ours, random, detail }: { label: string; ours: number; random: number; detail: string }) {
  return (
    <div className="p-5">
      <p className="text-sm text-muted">{label}</p>
      <div className="mt-2 flex items-baseline gap-3">
        <span className="text-3xl font-semibold tracking-tight">{percent(ours)}</span>
        <span className="text-sm text-muted">vs {percent(random)} for a random pick</span>
      </div>

      <div
        tabIndex={0}
        aria-label={`Our matches: ${percent(ours)}. Random pick: ${percent(random)}.`}
        className="group relative mt-4 cursor-default rounded-sm pt-1 outline-none focus-visible:ring-2 focus-visible:ring-pear"
      >
        <div className="relative h-1.5 rounded-full bg-subtle">
          <div className="h-full rounded-full bg-pear" style={{ width: percent(ours) }} />
          <div
            className="absolute -top-1 h-3.5 w-0.5 -translate-x-1/2 rounded-full bg-muted"
            style={{ left: percent(random) }}
          />
        </div>
        <div className="relative h-5">
          <span
            className="absolute top-1.5 -translate-x-1/2 whitespace-nowrap text-[11px] leading-none text-muted"
            style={{ left: percent(random) }}
          >
            random
          </span>
        </div>

        <div
          role="tooltip"
          className="pointer-events-none invisible absolute left-0 top-full z-10 mt-1 w-48 rounded-md border border-border bg-card px-3 py-2 text-xs opacity-0 shadow-sm transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
        >
          <p className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-pear" /> Our matches
            <span className="ml-auto font-medium">{percent(ours)}</span>
          </p>
          <p className="mt-1 flex items-center gap-2 text-muted">
            <span className="h-2.5 w-0.5 rounded-full bg-muted" /> Random pick
            <span className="ml-auto font-medium text-foreground">{percent(random)}</span>
          </p>
        </div>
      </div>

      <p className="mt-1 text-xs text-muted">{detail}</p>
    </div>
  );
}

function Panel({
  title,
  summary,
  className,
  children,
}: {
  title: string;
  summary: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`panel flex flex-col p-5 ${className ?? ""}`}>
      <h3 className="text-sm font-medium">{title}</h3>
      <p className="mt-1 text-sm text-muted">{summary}</p>
      <div className="mt-5 flex flex-1 flex-col">{children}</div>
    </div>
  );
}

function ClaudeBreakdown({ llm }: { llm: DashboardMetrics["llm"] }) {
  if (llm.arrivals === 0) {
    return (
      <div className="flex h-48 flex-col items-center justify-center gap-3 text-center text-sm text-muted">
        No fruits have arrived yet.
        <Link href="/dashboard/conversations" className="btn-secondary">
          Start a conversation
        </Link>
      </div>
    );
  }
  const rows = [
    { label: "Passed the fact check first try", count: llm.firstTry, color: "var(--viz-ours)", always: true },
    { label: "Passed on the second try", count: llm.retried, color: "var(--viz-ours-soft)", always: true },
    { label: "Fell back to the template", count: llm.llmFailed, color: "var(--viz-baseline)", always: true },
    { label: "No matches to announce", count: llm.noMatches, color: "var(--color-border)", always: false },
    { label: "No API key, template used", count: llm.noApiKey, color: "var(--color-border)", always: false },
    { label: "Before attempts were tracked", count: llm.untracked, color: "var(--color-border)", always: false },
  ].filter((row) => row.always || row.count > 0);

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex h-2 overflow-hidden rounded-full bg-subtle" aria-hidden>
        {rows.map((row) => (
          <div key={row.label} style={{ width: percent(ratio(row.count, llm.arrivals)), background: row.color }} />
        ))}
      </div>
      <ul className="mt-5 space-y-3 text-sm">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-2.5">
            <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: row.color }} />
            <span className={row.count === 0 ? "text-muted" : ""}>{row.label}</span>
            <span className="ml-auto font-medium">{row.count}</span>
          </li>
        ))}
      </ul>
      <p className="mt-auto pt-5 text-xs text-muted">
        Every percentage Claude writes is checked against the real scores before it is shown.
      </p>
    </div>
  );
}

type Supply = DashboardMetrics["replay"]["supply"];

const hardest = (supply: Supply) =>
  supply
    .filter((s) => s.grantable !== null && s.wanted > 0)
    .sort((a, b) => (a.grantable ?? 0) - (b.grantable ?? 0) || b.wanted - a.wanted);

function HardestSummary({ supply }: { supply: Supply }) {
  const worst = hardest(supply)[0];
  if (!worst) return <>Every wish can be granted by someone.</>;
  return (
    <>
      {percent(worst.wanted)} of {worst.wisher}s have a wish about the {FEATURE[worst.feature]}, and{" "}
      {worst.grantable === 0 ? "no" : percent(worst.grantable ?? 0) + " of"} {otherType(worst.wisher)}s can grant it. No
      matcher can fix that.
    </>
  );
}

function HardestWishes({ supply }: { supply: Supply }) {
  const rows = hardest(supply).slice(0, 5);
  return (
    <ul className="space-y-4 text-sm">
      {rows.map((s) => (
        <li key={`${s.wisher}-${s.feature}`}>
          <div className="flex items-baseline justify-between gap-4">
            <span>
              <span className="mr-1.5">{EMOJI[s.wisher]}</span>
              {capitalize(FEATURE[s.feature])}
              <span className="text-muted">, asked by {percent(s.wanted)} of {s.wisher}s</span>
            </span>
            <span className="shrink-0 font-medium">{percent(s.grantable ?? 0)} fit</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-subtle" aria-hidden>
            <div className="h-full rounded-full bg-pear" style={{ width: percent(s.grantable ?? 0) }} />
          </div>
        </li>
      ))}
      <li className="text-xs text-muted">Bar: share of the other basket that fully fits the wish.</li>
    </ul>
  );
}

function Methodology({ metrics }: { metrics: DashboardMetrics }) {
  const { replay, totals } = metrics;
  return (
    <details className="group text-sm">
      <summary className="cursor-pointer text-muted hover:text-foreground">How these numbers are calculated</summary>
      <ul className="mt-3 max-w-3xl list-disc space-y-1.5 pl-5 text-muted">
        <li>
          Each of the {replay.fruits} seed fruits is matched against the seed fruits of the other type, with the same
          scoring code as a live arrival. The basket never changes, so these numbers only move when the scoring does.
        </li>
        <li>
          Random pick: the average over every fruit in the other basket, dealbreakers included. There are no real
          outcomes (no fruit ever says yes or no), so chance is the fairest comparison.
        </li>
        <li>Match score: the harmonic mean of both sides&apos; scores for each fruit&apos;s best match. It&apos;s what the matcher maximises.</li>
        <li>
          Wishes granted: a strict yes/no count of what both fruits asked for. Near misses and unknowns count as not
          granted, and &ldquo;doesn&apos;t mind&rdquo; isn&apos;t a wish. It doesn&apos;t reuse the partial-credit scoring, so it&apos;s an
          independent check.
        </li>
        <li>Happy: a fruit gets at least 75% of its wishes. Exact ties go to the less-picked fruit, then the id.</li>
        <li>
          Claude numbers come from live arrivals. In the database: {totals.apples} apples, {totals.oranges} oranges,{" "}
          {totals.storedMatches} stored matches.
        </li>
      </ul>
    </details>
  );
}

// =============================================================================
// RECENT ARRIVALS
// =============================================================================

function RecentArrivals({ conversations, error }: { conversations: Conversation[]; error?: string }) {
  const rows = conversations.slice(0, 6);
  return (
    <section className="panel">
      <div className="flex items-center justify-between px-5 pt-5">
        <div>
          <h2 className="text-sm font-medium">Recent arrivals</h2>
          <p className="mt-1 text-sm text-muted">Each new fruit and its best match.</p>
        </div>
        {conversations.length > 0 && (
          <Link href="/dashboard/conversations" className="text-sm font-medium text-pear-ink hover:underline">
            View all
          </Link>
        )}
      </div>
      {error && <p className="px-5 pt-4 text-sm text-danger">{error}</p>}
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-y border-border text-left text-xs text-muted">
              <th className="px-5 py-2.5 font-medium">Fruit</th>
              <th className="px-5 py-2.5 font-medium">Best match</th>
              <th className="px-5 py-2.5 text-right font-medium">Score</th>
              <th className="px-5 py-2.5 font-medium">Message</th>
              <th className="px-5 py-2.5 text-right font-medium">Arrived</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-muted">
                  No arrivals yet.{" "}
                  <Link href="/dashboard/conversations" className="font-medium text-pear-ink hover:underline">
                    Start a conversation
                  </Link>{" "}
                  to match the first fruit.
                </td>
              </tr>
            )}
            {rows.map(({ fruit, topMatches, messages, createdAt }) => {
              const best = topMatches[0];
              return (
                <tr key={fruit.id} className="border-b border-border last:border-0 hover:bg-subtle">
                  <td className="px-5 py-3">
                    <Link href={conversationHref(fruit.id)} className="hover:underline">
                      <span className="mr-1.5">{EMOJI[fruit.type]}</span>
                      {capitalize(fruit.type)}{" "}
                      <span className="font-mono text-xs text-muted">{shortId(fruit.id)}</span>
                    </Link>
                  </td>
                  <td className="px-5 py-3">
                    {best ? (
                      <>
                        <span className="mr-1.5">{EMOJI[otherType(fruit.type)]}</span>
                        <span className="font-mono text-xs text-muted">{shortId(best.candidateId)}</span>
                      </>
                    ) : (
                      <span className="text-muted">No match</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right font-medium">{best ? percent(best.mutual) : "–"}</td>
                  <td className="px-5 py-3 text-muted">{messages.source === "llm" ? "Claude" : "Template"}</td>
                  <td className="px-5 py-3 text-right text-muted" suppressHydrationWarning>
                    {createdAt ? formatRelativeTime(createdAt) : "–"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// =============================================================================
// STATES
// =============================================================================

function ErrorNote({ children }: { children: React.ReactNode }) {
  return <div className="panel border-danger/40 px-5 py-4 text-sm text-danger">{children}</div>;
}
