"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Printer } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, Card, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/common/ui";
import { NoAccess } from "@/components/tables/CrudPage";
import { api } from "@/lib/api";
import { downloadExport } from "@/lib/download";
import { errorMessage, fmtDate, money, monthStartISO, pretty, todayISO } from "@/lib/utils";
import { useAuth } from "@/store/auth";

const MONEY = /(total|amount|value|paid|due|taxable|cgst|sgst|tax|revenue|cost|profit|outstanding|rate)$/i;
const NOT_MONEY = /(qty|quantity|days|age|margin|gst_rate|batch|invoice|entry)/i;
const DATE = /^(date|expiry)$/i;

export const REPORTS: Record<string, { title: string; desc: string; module: string; dates?: boolean; days?: boolean }> = {
  sales: { title: "Sales report", desc: "Invoice-wise sales with GST split and payment status", module: "reports", dates: true },
  purchase: { title: "Purchase report", desc: "Supplier bills with taxable value, GST and dues", module: "purchases", dates: true },
  stock: { title: "Stock report", desc: "Medicine-wise stock, value and status", module: "inventory" },
  expiry: { title: "Expiry report", desc: "Batches expiring within the chosen window, plus expired stock", module: "batches", days: true },
  profit: { title: "Profit by medicine", desc: "Revenue, cost of goods and margin per medicine", module: "reports", dates: true },
  gst: { title: "GST sales summary", desc: "HSN / rate-wise taxable value with CGST + SGST", module: "gst", dates: true },
  register: { title: "H1 / Schedule X register", desc: "Statutory dispensing records", module: "compliance" },
  "supplier-due": { title: "Supplier outstanding", desc: "What you owe each supplier", module: "suppliers" },
};

export function ReportTable({ name, back = "/reports" }: { name: string; back?: string }) {
  const meta = REPORTS[name];
  const can = useAuth((s) => s.can);
  const [from, setFrom] = useState(monthStartISO());
  const [to, setTo] = useState(todayISO());
  const [days, setDays] = useState("90");
  const params = { from: meta?.dates ? from : undefined, to: meta?.dates ? to : undefined, days: meta?.days ? days : undefined };
  const q = useQuery({ queryKey: ["report", name, params], enabled: !!meta, queryFn: async () => (await api.get<{ title: string; count: number; results: Record<string, unknown>[] }>(`/reports/${name}/`, { params })).data });
  if (!meta) return <EmptyState text="Unknown report" />;
  if (!can(meta.module, "view") && !can("reports", "view")) return <NoAccess />;
  const rows = q.data?.results ?? [];
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const isMoney = (k: string) => MONEY.test(k) && !NOT_MONEY.test(k);
  const totals = Object.fromEntries(cols.filter(isMoney).map((k) => [k, rows.reduce((s, r) => s + (Number(r[k]) || 0), 0)]));
  const fmt = (k: string, v: unknown) => (v === null || v === undefined || v === "" ? "—" : DATE.test(k) ? fmtDate(v) : isMoney(k) ? money(v, true) : typeof v === "string" ? pretty(v) === v ? v : v : String(v));
  return (
    <div>
      <PageHeader title={meta.title} subtitle={meta.desc} actions={<Link href={back} className="inline-flex items-center gap-1.5 rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:border-brand-500"><ArrowLeft className="h-4 w-4" /> All reports</Link>} />
      <Card>
        <div className="no-print flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50/60 p-3.5">
          {meta.dates && <><label className="text-sm text-slate-500">From <input type="date" className="input !w-auto" value={from} onChange={(e) => setFrom(e.target.value)} /></label><label className="text-sm text-slate-500">To <input type="date" className="input !w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></label></>}
          {meta.days && <label className="text-sm text-slate-500">Expiring within <select className="input !w-auto" value={days} onChange={(e) => setDays(e.target.value)}>{["30", "60", "90", "180", "365"].map((d) => <option key={d} value={d}>{d} days</option>)}</select></label>}
          <div className="ml-auto flex gap-2">
            {can("reports", "export") && (["xlsx", "csv", "pdf"] as const).map((f) => <Button key={f} variant="secondary" size="sm" onClick={() => downloadExport(`/reports/${name}/`, params, f)}><Download className="h-3.5 w-3.5" /> {f === "xlsx" ? "Excel" : f.toUpperCase()}</Button>)}
            <Button variant="secondary" size="sm" onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Print</Button>
          </div>
        </div>
        <div id="printable" className="overflow-x-auto">
          {q.isLoading ? <Spinner /> : q.isError ? <ErrorState text={errorMessage(q.error)} onRetry={() => q.refetch()} /> : !rows.length ? <EmptyState text="No data for this period" /> : (
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-white text-[11px] uppercase tracking-wider text-slate-500"><tr>{cols.map((c) => <th key={c} className={`whitespace-nowrap px-4 py-3 ${isMoney(c) ? "text-right" : ""}`}>{c.replace(/_/g, " ")}</th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">{rows.map((r, i) => <tr key={i} className="hover:bg-brand-50/50">{cols.map((c) => <td key={c} className={`whitespace-nowrap px-4 py-2.5 ${isMoney(c) ? "text-right" : ""}`}>{fmt(c, r[c])}</td>)}</tr>)}</tbody>
              {Object.keys(totals).length > 0 && <tfoot className="border-t-2 border-slate-200 bg-slate-50 font-bold"><tr>{cols.map((c, i) => <td key={c} className={`px-4 py-3 ${isMoney(c) ? "text-right" : ""}`}>{i === 0 ? `Total (${rows.length})` : isMoney(c) ? money(totals[c], true) : ""}</td>)}</tr></tfoot>}
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}
