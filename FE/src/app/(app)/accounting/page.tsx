"use client";

import { useState } from "react";
import { Bars } from "@/components/common/charts";
import { Card, CardHeader, ErrorState, PageHeader, Spinner, StatCard } from "@/components/common/ui";
import { NoAccess } from "@/components/tables/CrudPage";
import { useGet } from "@/hooks/useGet";
import { errorMessage, money, monthStartISO, todayISO } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import { ArrowDownCircle, ArrowUpCircle, Landmark, TrendingUp } from "lucide-react";

interface PL { revenue: number; cogs: number; gross_profit: number; expenses: number; net_profit: number; expenses_by_category: { category: string; amount: number }[]; received: number; paid: number }
export default function Page() {
  const can = useAuth((s) => s.can);
  const [from, setFrom] = useState(monthStartISO());
  const [to, setTo] = useState(todayISO());
  const { data, isLoading, error } = useGet<PL>("/accounting/dashboard/", { from, to }, can("accounting", "view"));
  if (!can("accounting", "view")) return <NoAccess />;
  return (
    <div className="space-y-5">
      <PageHeader title="Profit & loss" subtitle="Revenue (ex-GST) less cost of goods sold and expenses" actions={<div className="flex items-center gap-2 text-sm"><input type="date" className="input !w-auto" value={from} onChange={(e) => setFrom(e.target.value)} />–<input type="date" className="input !w-auto" value={to} onChange={(e) => setTo(e.target.value)} /></div>} />
      {isLoading ? <Spinner /> : error || !data ? <ErrorState text={errorMessage(error)} /> : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Revenue (taxable)" value={money(data.revenue)} icon={<Landmark />} tone="navy" />
            <StatCard label="Gross profit" value={money(data.gross_profit)} hint={`COGS ${money(data.cogs)}`} icon={<TrendingUp />} tone="green" />
            <StatCard label="Expenses" value={money(data.expenses)} icon={<ArrowDownCircle />} tone="amber" />
            <StatCard label="Net profit" value={money(data.net_profit)} icon={<ArrowUpCircle />} tone={data.net_profit >= 0 ? "green" : "red"} />
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card><CardHeader title="Expenses by head" /><div className="p-4">{data.expenses_by_category.length ? <Bars horizontal data={data.expenses_by_category} x="category" series={[{ key: "amount", label: "Amount", color: "#142B4A" }]} /> : <p className="py-10 text-center text-sm text-slate-500">No expenses in this period</p>}</div></Card>
            <Card><CardHeader title="Cash movement with parties" /><div className="space-y-3 p-5 text-sm"><div className="flex justify-between"><span>Received from customers</span><b className="text-emerald-700">{money(data.received)}</b></div><div className="flex justify-between"><span>Paid to suppliers</span><b className="text-red-600">{money(data.paid)}</b></div></div></Card>
          </div>
        </>
      )}
    </div>
  );
}
