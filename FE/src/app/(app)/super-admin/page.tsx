"use client";
import { Building2, IndianRupee, TrendingUp, Users } from "lucide-react";
import { Bars } from "@/components/common/charts";
import { Card, CardHeader, ErrorState, PageHeader, Spinner, StatCard } from "@/components/common/ui";
import { useGet } from "@/hooks/useGet";
import { compact, errorMessage } from "@/lib/utils";

interface D { tenants: number; active: number; trial: number; expired: number; mrr: number; arr: number; by_plan: { plan__name: string; n: number }[] }
export default function Page() {
  const { data, isLoading, error } = useGet<D>("/saas/dashboard/");
  if (isLoading) return <Spinner />;
  if (error || !data) return <ErrorState text={errorMessage(error)} />;
  return (
    <div className="space-y-5">
      <PageHeader title="Nirghos SaaS control" subtitle="All pharmacies on the platform" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Tenants" value={data.tenants} hint={`${data.trial} on trial`} icon={<Building2 />} tone="navy" />
        <StatCard label="Active subscriptions" value={data.active} hint={`${data.expired} expired`} icon={<Users />} tone="green" />
        <StatCard label="MRR" value={compact(data.mrr)} icon={<IndianRupee />} tone="blue" />
        <StatCard label="ARR" value={compact(data.arr)} icon={<TrendingUp />} tone="violet" />
      </div>
      <Card><CardHeader title="Tenants by plan" /><div className="p-4"><Bars data={data.by_plan} x="plan__name" series={[{ key: "n", label: "Tenants", color: "#0D9668" }]} kind="number" /></div></Card>
    </div>
  );
}
