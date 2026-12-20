"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, PageHeader, Spinner, StatCard, Tabs } from "@/components/common/ui";
import { CrudPage, NoAccess } from "@/components/tables/CrudPage";
import { useGet } from "@/hooks/useGet";
import { api } from "@/lib/api";
import { daysTone, errorMessage, expiryLabel, fmtDate, money } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import { AlertTriangle, CalendarClock, ShieldAlert, Skull } from "lucide-react";

interface Sum { d30: { batches: number; value: number }; d60: { batches: number; value: number }; d90: { batches: number; value: number }; d180: { batches: number; value: number }; expired: { batches: number; value: number }; quarantine: { batches: number; qty: number } }

export default function ExpiryPage() {
  const can = useAuth((s) => s.can);
  const [tab, setTab] = useState("near");
  const [days, setDays] = useState("90");
  const qc = useQueryClient();
  const { data } = useGet<Sum>("/batches/summary/", undefined, can("batches", "view"));
  const act = useMutation({
    mutationFn: async ({ id, path }: { id: string; path: string }) => api.post(`/batches/${id}/${path}/`, {}),
    onSuccess: () => { toast.success("Done"); qc.invalidateQueries(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  if (!can("batches", "view")) return <NoAccess />;
  return (
    <div>
      <PageHeader title="Batch & expiry control" subtitle="Near-expiry stock, expired batches and quarantine" />
      {!data ? <Spinner /> : (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard label="Expiring in 30 days" value={data.d30.batches} hint={money(data.d30.value)} icon={<AlertTriangle />} tone="red" />
          <StatCard label="Expiring in 60 days" value={data.d60.batches} hint={money(data.d60.value)} icon={<CalendarClock />} tone="amber" />
          <StatCard label="Expiring in 90 days" value={data.d90.batches} hint={money(data.d90.value)} icon={<CalendarClock />} tone="amber" />
          <StatCard label="Already expired" value={data.expired.batches} hint={`${money(data.expired.value)} at cost`} icon={<Skull />} tone="red" />
          <StatCard label="In quarantine" value={data.quarantine.batches} hint={`${data.quarantine.qty} units`} icon={<ShieldAlert />} tone="navy" />
        </div>
      )}
      <Tabs value={tab} onChange={setTab} tabs={[{ value: "near", label: "Near expiry" }, { value: "expired", label: "Expired" }, { value: "quarantine", label: "Quarantine / returns" }]} />
      {tab === "near" && (
        <div className="mb-3 flex items-center gap-2 text-sm">Show batches expiring within
          <select className="input !w-auto" value={days} onChange={(e) => setDays(e.target.value)}>{["30", "60", "90", "180", "365"].map((d) => <option key={d} value={d}>{d} days</option>)}</select>
        </div>
      )}
      <div key={tab + days}>
        <CrudPage title={tab === "near" ? "Near-expiry stock" : tab === "expired" ? "Expired stock" : "Quarantine"} endpoint="batches" module="batches" readOnly allowDelete={false}
          baseParams={{ view: tab, days }}
          columns={[{ key: "medicine", label: "Medicine" }, { key: "batch_no", label: "Batch" }, { key: "expiry_date", label: "Expiry", render: (r) => <span>{fmtDate(r.expiry_date)} <Badge tone={daysTone(Number(r.days_to_expiry))}>{expiryLabel(Number(r.days_to_expiry))}</Badge></span> },
            { key: "qty", label: "Sellable" }, { key: "quarantine_qty", label: "Quarantine" }, { key: "supplier", label: "Supplier" }, { key: "stock_value", label: "Value", render: (r) => money(r.stock_value) }]}
          rowActions={(r) => (
            <>
              {Number(r.qty) > 0 && can("batches", "edit") && (tab !== "quarantine") && <Button size="sm" variant="secondary" loading={act.isPending} onClick={() => act.mutate({ id: r.id, path: "quarantine" })}>Quarantine</Button>}
              {Number(r.quarantine_qty) > 0 && !r.is_expired && can("batches", "approve") && <Button size="sm" variant="soft" onClick={() => act.mutate({ id: r.id, path: "release" })}>Release (inspected)</Button>}
              {(Number(r.quarantine_qty) > 0 || (r.is_expired && Number(r.qty) > 0)) && can("batches", "approve") && <Button size="sm" variant="danger" onClick={() => confirm("Write off this stock permanently?") && act.mutate({ id: r.id, path: "write-off" })}>Write off</Button>}
            </>
          )} />
      </div>
      <Card className="mt-4 p-4 text-sm text-slate-600">Expired and quarantined stock can never be billed. Returned medicines land in quarantine and must be inspected and released by a user with approval rights.</Card>
    </div>
  );
}
