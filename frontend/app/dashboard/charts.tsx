"use client";

import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DashboardMetrics, FruitType } from "@/lib/types";
import { EMOJI, percent, shortId } from "./format";

type Replay = DashboardMetrics["replay"];

const OURS = "var(--viz-ours)";
const OURS_SOFT = "var(--viz-ours-soft)";
const BASELINE = "var(--viz-baseline)";
const AXIS = { fontSize: 11, fill: "var(--color-muted)" };
const CURSOR = { fill: "var(--color-subtle)" };

function TooltipBox({ title, rows }: { title: string; rows: { label: string; value: string; color?: string }[] }) {
  return (
    <div className="panel px-3 py-2 text-xs shadow-sm">
      <p className="mb-1 font-medium">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2 text-muted">
          {row.color && <span className="inline-block h-2 w-2 rounded-full" style={{ background: row.color }} />}
          <span>{row.label}</span>
          <span className="ml-auto pl-3 font-medium text-foreground">{row.value}</span>
        </p>
      ))}
    </div>
  );
}

function Legend({ items }: { items: { label: string; color: string }[] }) {
  return (
    <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full" style={{ background: item.color }} /> {item.label}
        </span>
      ))}
    </div>
  );
}

interface TipProps<Row> {
  active?: boolean;
  payload?: { payload: Row }[];
}

// -----------------------------------------------------------------------------
// Match scores
// -----------------------------------------------------------------------------

interface BinRow {
  tick: string;
  range: string;
  ours: number;
  random: number;
}

function BinTip({ active, payload }: TipProps<BinRow>) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <TooltipBox
      title={`Score ${row.range}`}
      rows={[
        { label: "Our top matches", value: percent(row.ours), color: OURS },
        { label: "All possible pairs", value: percent(row.random), color: BASELINE },
      ]}
    />
  );
}

export function ScoreDistributionChart({ distribution }: { distribution: Replay["distribution"] }) {
  const data: BinRow[] = distribution.map((b) => ({
    tick: `${Math.round(b.from * 100)}`,
    range: `${Math.round(b.from * 100)}–${Math.round(b.to * 100)}%`,
    ours: b.ours,
    random: b.random,
  }));
  return (
    <div>
      <Legend
        items={[
          { label: "Our top matches", color: OURS },
          { label: "All possible pairs", color: BASELINE },
        ]}
      />
      <ResponsiveContainer width="100%" height={232}>
        <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: -12 }} barGap={2} barCategoryGap="20%">
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis
            dataKey="tick"
            tick={AXIS}
            tickLine={false}
            axisLine={{ stroke: "var(--color-border)" }}
            interval={0}
            tickFormatter={(t) => `${t}%`}
          />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} tickFormatter={percent} width={44} />
          <Tooltip content={<BinTip />} cursor={CURSOR} />
          <Bar dataKey="ours" fill={OURS} radius={[3, 3, 0, 0]} isAnimationActive={false} />
          <Bar dataKey="random" fill={BASELINE} radius={[3, 3, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
      <p className="mt-2 text-center text-xs text-muted">Match score</p>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Popularity
// -----------------------------------------------------------------------------

interface PickRow {
  id: string;
  type: FruitType;
  count: number;
  top: boolean;
}

function PickTip({ active, payload }: TipProps<PickRow>) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <TooltipBox
      title={`${EMOJI[row.type]} ${row.type} ${shortId(row.id)}`}
      rows={[{ label: "In a top 3", value: `${row.count} time${row.count === 1 ? "" : "s"}` }]}
    />
  );
}

export function PopularityChart({ popularity }: { popularity: Replay["popularity"] }) {
  const topCount = Math.ceil(popularity.picks.length / 10);
  const data: PickRow[] = popularity.picks.map((p, i) => ({ ...p, top: i < topCount }));
  return (
    <div>
      <Legend
        items={[
          { label: `Top ${topCount} fruits`, color: OURS },
          { label: "Everyone else", color: OURS_SOFT },
        ]}
      />
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: -12 }} barCategoryGap={2}>
          <CartesianGrid vertical={false} stroke="var(--color-border)" />
          <XAxis dataKey="id" tick={false} tickLine={false} axisLine={{ stroke: "var(--color-border)" }} height={4} />
          <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} width={44} />
          <Tooltip content={<PickTip />} cursor={CURSOR} />
          <Bar dataKey="count" radius={[2, 2, 0, 0]} isAnimationActive={false}>
            {data.map((row) => (
              <Cell key={row.id} fill={row.top ? OURS : OURS_SOFT} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p className="mt-2 text-center text-xs text-muted">Each bar is one seed fruit: how many top-3 lists it is in</p>
    </div>
  );
}
