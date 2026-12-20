"use client";
import { BarChart3, BookText, CalendarClock, IndianRupee, Percent, Boxes, Truck, Wallet } from "lucide-react";
import Link from "next/link";
import { Card, PageHeader } from "@/components/common/ui";
import { REPORTS } from "@/components/reports/ReportTable";
import { useAuth } from "@/store/auth";

const ICON: Record<string, typeof BarChart3> = { sales: IndianRupee, purchase: Truck, stock: Boxes, expiry: CalendarClock, profit: BarChart3, gst: Percent, register: BookText, "supplier-due": Wallet };
export default function Page() {
  const can = useAuth((s) => s.can);
  return (
    <div>
      <PageHeader title="Reports & analytics" subtitle="Filter by date and branch, then export to Excel / PDF or print" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Object.entries(REPORTS).filter(([, m]) => can(m.module, "view") || can("reports", "view")).map(([k, m]) => { const I = ICON[k] ?? BarChart3; return (
          <Link key={k} href={`/reports/${k}`}><Card className="h-full p-5 transition hover:-translate-y-0.5 hover:border-brand-400 hover:shadow-lg"><div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-700"><I className="h-5 w-5" /></div><div className="font-semibold text-navy">{m.title}</div><p className="mt-1 text-sm text-slate-500">{m.desc}</p></Card></Link>); })}
      </div>
    </div>
  );
}
