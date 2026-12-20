"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Boxes, IndianRupee, Pill, TrendingUp, XCircle } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner, StatCard } from "@/components/common/ui";
import { NoAccess } from "@/components/tables/CrudPage";
import { useGet } from "@/hooks/useGet";
import { api } from "@/lib/api";
import { downloadExport } from "@/lib/download";
import { compact, errorMessage, money } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import { Download, Search } from "lucide-react";

interface Dash { total_medicines: number; total_units: number; low_stock: number; out_of_stock: number; near_expiry: number; expired: number; stock_value: number; selling_value: number; margin: number; pending_adjustments: number }
interface StockRow { id: string; name: string; sku: string; category: string; manufacturer: string; schedule: string; rack: string; min_stock: number; max_stock: number; available: number; expired: number; quarantine: number; batches: number; stock_value: number; mrp_value: number; state: string }

function Inner() {
  const can = useAuth((s) => s.can);
  const sp = useSearchParams();
  const [search, setSearch] = useState("");
  const [state, setState] = useState(sp.get("state") ?? "");
  const dash = useGet<Dash>("/inventory/dashboard/", undefined, can("inventory", "view"));
  const params = { search: search || undefined, state: state || undefined };
  const list = useQuery({ queryKey: ["stock-overview", params], queryFn: async () => (await api.get<{ count: number; results: StockRow[] }>("/stock/overview/", { params })).data, enabled: can("inventory", "view") });
  if (!can("inventory", "view")) return <NoAccess />;
  const d = dash.data;
  return (
    <div className="space-y-5">
      <PageHeader title="Stock overview" subtitle="Medicine-wise stock for the selected branch (batch-wise, FEFO)" actions={can("inventory", "export") ? <Button variant="secondary" onClick={() => downloadExport("/stock/overview/", params, "xlsx")}><Download className="h-4 w-4" /> Export</Button> : undefined} />
      {d && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <StatCard label="Medicines" value={d.total_medicines} hint={`${d.total_units.toLocaleString("en-IN")} units`} icon={<Pill />} tone="navy" />
          <StatCard label="Stock value (cost)" value={compact(d.stock_value)} icon={<IndianRupee />} tone="green" />
          <StatCard label="Selling value (MRP)" value={compact(d.selling_value)} hint={`Margin ${compact(d.margin)}`} icon={<TrendingUp />} tone="blue" />
          <StatCard label="Low stock" value={d.low_stock} icon={<AlertTriangle />} tone="amber" onClick={() => setState("low")} />
          <StatCard label="Out of stock" value={d.out_of_stock} icon={<XCircle />} tone="red" onClick={() => setState("out")} />
          <StatCard label="Expired / near" value={`${d.expired} / ${d.near_expiry}`} hint={d.pending_adjustments ? `${d.pending_adjustments} adjustments pending` : "batches"} icon={<Boxes />} tone="violet" />
        </div>
      )}
      <Card>
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800">
          <div className="relative w-full max-w-xs"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" /><input className="input pl-9" placeholder="Search medicine, generic, barcode…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
          <select className="input !w-auto" aria-label="Stock state" value={state} onChange={(e) => setState(e.target.value)}><option value="">All stock</option><option value="ok">Healthy</option><option value="low">Low stock</option><option value="out">Out of stock</option></select>
        </div>
        {list.isLoading ? <Spinner /> : list.isError ? <ErrorState text={errorMessage(list.error)} /> : !list.data?.results.length ? <EmptyState text="No medicines match" /> : (
          <div className="max-h-[65vh] overflow-auto"><table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-white text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-900"><tr><th className="px-4 py-3">Medicine</th><th>Category</th><th>Rack</th><th className="text-right">Available</th><th className="text-right">Min</th><th className="text-right">Quarantine</th><th className="text-right">Expired</th><th className="text-right">Batches</th><th className="text-right">Value (cost)</th><th className="px-4">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {list.data.results.map((r) => (
                <tr key={r.id} className="hover:bg-brand-50/50"><td className="px-4 py-2.5 font-medium">{r.name} {r.schedule !== "none" && <Badge tone={r.schedule === "H" ? "amber" : "red"} dot={false}>{r.schedule}</Badge>}</td><td className="text-slate-500">{r.category}</td><td className="text-slate-500">{r.rack || "—"}</td>
                  <td className="text-right font-semibold">{r.available}</td><td className="text-right text-slate-500">{r.min_stock}</td><td className="text-right">{r.quarantine || "—"}</td><td className={`text-right ${r.expired ? "font-semibold text-red-600" : ""}`}>{r.expired || "—"}</td><td className="text-right">{r.batches}</td>
                  <td className="text-right">{money(r.stock_value)}</td><td className="px-4"><Badge tone={r.state === "ok" ? "green" : r.state === "low" ? "amber" : "red"}>{r.state === "ok" ? "In stock" : r.state === "low" ? "Low stock" : "Out of stock"}</Badge></td></tr>
              ))}
            </tbody></table></div>
        )}
      </Card>
    </div>
  );
}

export default function InventoryPage() {
  return <Suspense fallback={<Spinner />}><Inner /></Suspense>;
}
