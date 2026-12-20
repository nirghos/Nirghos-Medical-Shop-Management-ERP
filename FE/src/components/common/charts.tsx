"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { compact, money, pretty } from "@/lib/utils";

/** Brand-led categorical palette: green, navy, sky, amber, sky, violet, rose, teal */
export const PALETTE = ["#0D9668", "#142B4A", "#0EA5E9", "#F59E0B", "#8B5CF6", "#DC5252", "#14B8A6", "#64748B"];

const axis = { fontSize: 11, fill: "#64748B" };
const grid = <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />;

function tipFormatter(kind: "money" | "number") {
  return (v: unknown) => (kind === "money" ? money(v) : Number(v).toLocaleString("en-IN"));
}

const tipStyle = { borderRadius: 12, border: "1px solid #e2e8f0", boxShadow: "0 8px 24px -12px rgba(20,43,69,.25)", fontSize: 12 };

export function TrendArea({ data, x, series, height = 260, kind = "money" }: { data: object[]; x: string; series: { key: string; label: string; color?: string }[]; height?: number; kind?: "money" | "number" }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`g-${s.key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color ?? PALETTE[i]} stopOpacity={0.28} />
              <stop offset="100%" stopColor={s.color ?? PALETTE[i]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        {grid}
        <XAxis dataKey={x} tick={axis} tickLine={false} axisLine={false} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => (kind === "money" ? compact(v) : String(v))} />
        <Tooltip formatter={tipFormatter(kind)} contentStyle={tipStyle} />
        {series.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => (
          <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color ?? PALETTE[i]} strokeWidth={2.2} fill={`url(#g-${s.key})`} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function Bars({
  data, x, series, height = 260, kind = "money", horizontal, stacked,
}: { data: object[]; x: string; series: { key: string; label: string; color?: string }[]; height?: number; kind?: "money" | "number"; horizontal?: boolean; stacked?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 8, right: 8, left: horizontal ? 8 : 0, bottom: 0 }}>
        {horizontal ? <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} /> : grid}
        {horizontal ? (
          <>
            <XAxis type="number" tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => (kind === "money" ? compact(v) : String(v))} />
            <YAxis type="category" dataKey={x} tick={axis} tickLine={false} axisLine={false} width={120} />
          </>
        ) : (
          <>
            <XAxis dataKey={x} tick={axis} tickLine={false} axisLine={false} />
            <YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => (kind === "money" ? compact(v) : String(v))} />
          </>
        )}
        <Tooltip formatter={tipFormatter(kind)} contentStyle={tipStyle} cursor={{ fill: "rgba(22,163,106,0.06)" }} />
        {series.length > 1 && <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />}
        {series.map((s, i) => (
          <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color ?? PALETTE[i]} radius={horizontal ? [0, 6, 6, 0] : [6, 6, 0, 0]} maxBarSize={36} stackId={stacked ? "s" : undefined} />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export function Lines({ data, x, series, height = 260, kind = "money" }: { data: object[]; x: string; series: { key: string; label: string; color?: string }[]; height?: number; kind?: "money" | "number" }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        {grid}
        <XAxis dataKey={x} tick={axis} tickLine={false} axisLine={false} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => (kind === "money" ? compact(v) : String(v))} />
        <Tooltip formatter={tipFormatter(kind)} contentStyle={tipStyle} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        {series.map((s, i) => (
          <Line key={s.key} type="monotone" dataKey={s.key} name={s.label} stroke={s.color ?? PALETTE[i]} strokeWidth={2.2} dot={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function Donut({ data, nameKey, valueKey, height = 220, kind = "money", labels }: { data: object[]; nameKey: string; valueKey: string; height?: number; kind?: "money" | "number"; labels?: Record<string, string> }) {
  const rows = data as Record<string, unknown>[];
  const total = rows.reduce((s, r) => s + Number(r[valueKey] ?? 0), 0);
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={rows} dataKey={valueKey} nameKey={nameKey} innerRadius="62%" outerRadius="92%" paddingAngle={2} stroke="none">
              {rows.map((_, i) => (
                <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip formatter={tipFormatter(kind)} contentStyle={tipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="text-[11px] text-slate-500">Total</div>
            <div className="font-display text-base font-bold text-navy dark:text-white">{kind === "money" ? compact(total) : total.toLocaleString("en-IN")}</div>
          </div>
        </div>
      </div>
      <ul className="w-full space-y-2 text-sm">
        {rows.map((r, i) => (
          <li key={i} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
              <span className="truncate text-slate-600 dark:text-slate-300">{labels?.[String(r[nameKey])] ?? pretty(r[nameKey])}</span>
            </span>
            <span className="shrink-0 font-semibold text-slate-800 dark:text-slate-100">
              {kind === "money" ? money(r[valueKey]) : Number(r[valueKey]).toLocaleString("en-IN")}
              <span className="ml-1.5 text-xs font-normal text-slate-400">{total ? Math.round((Number(r[valueKey]) / total) * 100) : 0}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
