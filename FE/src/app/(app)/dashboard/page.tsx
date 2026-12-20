"use client";

import { AlertTriangle, ArrowRight, Boxes, CalendarClock, IndianRupee, Pill, ReceiptText, ShoppingCart, TrendingUp, Truck, Users } from "lucide-react";
import Link from "next/link";
import { Bars, Donut, TrendArea } from "@/components/common/charts";
import { Badge, Card, CardHeader, EmptyState, ErrorState, PageHeader, Spinner, StatCard } from "@/components/common/ui";
import { NoAccess } from "@/components/tables/CrudPage";
import { useGet } from "@/hooks/useGet";
import { compact, daysTone, errorMessage, expiryLabel, fmtDate, fmtTime, money, pretty } from "@/lib/utils";
import { useAuth } from "@/store/auth";

interface Dash {
  today: { sales: number; invoices: number; profit: number; purchase: number };
  month: { sales: number; purchase: number; expenses: number };
  inventory: { total_medicines: number; low_stock: number; out_of_stock: number; near_expiry: number; expired: number; stock_value: number };
  customers: number; suppliers: number; supplier_due: number; customer_due: number;
  trend: { date: string; sales: number; purchase: number }[];
  top_medicines: { name: string; qty: number; amount: number }[];
  payment_mix: { mode: string; amount: number }[];
  alerts: {
    low_stock: { name: string; stock: number; min: number }[];
    near_expiry: { name: string; batch: string; expiry: string; days: number; qty: number }[];
    expired: { name: string; batch: string; expiry: string; qty: number }[];
  };
  recent_sales: { invoice_no: string; customer: string; total: number; mode: string; time: string }[];
}

export default function DashboardPage() {
  const can = useAuth((s) => s.can);
  const user = useAuth((s) => s.user);
  const { data, isLoading, error, refetch } = useGet<Dash>("/dashboard/", undefined, can("dashboard", "view"));
  if (!can("dashboard", "view")) return <NoAccess />;
  if (isLoading) return <Spinner className="py-32" />;
  if (error || !data) return <ErrorState text={errorMessage(error)} onRetry={() => refetch()} />;
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const inv = data.inventory;
  const trend = data.trend.map((t) => ({ ...t, label: new Date(t.date + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) }));
  const margin = data.today.sales ? (data.today.profit / data.today.sales) * 100 : 0;

  return (
    <div className="space-y-5">
      <PageHeader title={`${greet}, ${user?.first_name || user?.username} 👋`} subtitle="Here is how your pharmacy is doing today." actions={can("pos", "create") ? (
        <Link href="/pos" className="inline-flex items-center gap-2 rounded-[10px] bg-brand-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700"><ShoppingCart className="h-4 w-4" /> New bill</Link>
      ) : undefined} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Today's sales" value={money(data.today.sales)} hint={`${data.today.invoices} bills`} icon={<IndianRupee />} tone="navy" />
        <StatCard label="Estimated profit today" value={money(data.today.profit)} hint={`${margin.toFixed(1)}% margin`} icon={<TrendingUp />} tone="green" />
        <StatCard label="Today's purchase" value={money(data.today.purchase)} hint={`Month: ${compact(data.month.purchase)}`} icon={<Truck />} tone="blue" />
        <StatCard label="Stock value (cost)" value={compact(inv.stock_value)} hint={`${inv.total_medicines} medicines`} icon={<Boxes />} tone="violet" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link href="/inventory?state=low"><StatCard label="Low stock" value={inv.low_stock} hint={`${inv.out_of_stock} out of stock`} icon={<AlertTriangle />} tone="amber" /></Link>
        <Link href="/batches/expiry"><StatCard label="Near expiry batches" value={inv.near_expiry} hint="needs action" icon={<CalendarClock />} tone="amber" /></Link>
        <Link href="/batches/expiry"><StatCard label="Expired stock" value={inv.expired} hint="quarantine / return" icon={<Pill />} tone="red" /></Link>
        <StatCard label="Supplier due" value={compact(data.supplier_due)} hint={`Customer due ${compact(data.customer_due)}`} icon={<Users />} tone="red" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Sales vs purchase" subtitle="Last 30 days" />
          <div className="p-4"><TrendArea data={trend} x="label" series={[{ key: "sales", label: "Sales", color: "#0D9668" }, { key: "purchase", label: "Purchase", color: "#142B4A" }]} /></div>
        </Card>
        <Card>
          <CardHeader title="Payment summary" subtitle="Today" />
          <div className="p-4">{data.payment_mix.length ? <Donut data={data.payment_mix.map((p) => ({ ...p, mode: p.mode.toUpperCase() }))} nameKey="mode" valueKey="amount" /> : <EmptyState text="No payments yet today" />}</div>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader title="Top selling medicines" subtitle="Last 30 days" />
          <div className="p-4">{data.top_medicines.length ? <Bars horizontal data={data.top_medicines} x="name" series={[{ key: "amount", label: "Revenue", color: "#0D9668" }]} height={280} /> : <EmptyState text="No sales yet" />}</div>
        </Card>
        <Card>
          <CardHeader title="Expiry alerts" actions={<Link href="/batches/expiry" className="text-xs font-semibold text-brand-700">View all <ArrowRight className="inline h-3 w-3" /></Link>} />
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.alerts.expired.map((b) => (
              <li key={b.batch + b.name} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm"><div><div className="font-medium">{b.name}</div><div className="text-xs text-slate-500">Batch {b.batch} · {b.qty} units</div></div><Badge tone="red">Expired</Badge></li>
            ))}
            {data.alerts.near_expiry.map((b) => (
              <li key={b.batch + b.name} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm"><div><div className="font-medium">{b.name}</div><div className="text-xs text-slate-500">Batch {b.batch} · {fmtDate(b.expiry)} · {b.qty} units</div></div><Badge tone={daysTone(b.days)}>{expiryLabel(b.days)}</Badge></li>
            ))}
            {!data.alerts.expired.length && !data.alerts.near_expiry.length && <li><EmptyState text="Nothing is close to expiry 🎉" /></li>}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Low stock" actions={<Link href="/inventory?state=low" className="text-xs font-semibold text-brand-700">View all <ArrowRight className="inline h-3 w-3" /></Link>} />
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.alerts.low_stock.map((m) => (
              <li key={m.name} className="flex items-center justify-between gap-2 px-5 py-2.5 text-sm"><div className="font-medium">{m.name}</div><span className="text-xs text-slate-500">{m.stock} left · min {m.min}</span></li>
            ))}
            {!data.alerts.low_stock.length && <li><EmptyState text="Stock levels look healthy" /></li>}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="Recent sales" icon={<ReceiptText className="h-4 w-4" />} actions={<Link href="/sales" className="text-xs font-semibold text-brand-700">All invoices <ArrowRight className="inline h-3 w-3" /></Link>} />
        <div className="overflow-x-auto"><table className="w-full text-sm"><tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {data.recent_sales.map((s) => (
            <tr key={s.invoice_no}><td className="px-5 py-2.5 font-medium">{s.invoice_no}</td><td className="px-3">{s.customer}</td><td className="px-3"><Badge tone="slate">{pretty(s.mode)}</Badge></td><td className="px-3 text-slate-500">{fmtTime(s.time)}</td><td className="px-5 text-right font-semibold">{money(s.total)}</td></tr>
          ))}
          {!data.recent_sales.length && <tr><td><EmptyState text="No bills yet" /></td></tr>}
        </tbody></table></div>
      </Card>
    </div>
  );
}
