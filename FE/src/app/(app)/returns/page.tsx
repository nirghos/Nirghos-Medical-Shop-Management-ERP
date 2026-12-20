"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Modal, Spinner } from "@/components/common/ui";
import { CrudPage } from "@/components/tables/CrudPage";
import { useGet } from "@/hooks/useGet";
import { api } from "@/lib/api";
import { errorMessage, fmtDate, money } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import type { Invoice } from "@/components/sales/InvoicePrint";
import type { Paginated } from "@/types";

const REASONS = ["Wrong Medicine", "Damaged Product", "Expired Product", "Near Expiry", "Customer Return", "Other"];

function NewReturn({ onDone }: { onDone: () => void }) {
  const [q, setQ] = useState("");
  const [invId, setInvId] = useState("");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [reason, setReason] = useState(REASONS[4]);
  const [mode, setMode] = useState("cash");
  const list = useGet<Paginated<Invoice>>("/invoices/", { search: q || undefined, status: "final", page_size: 8 });
  const inv = useGet<Invoice>(`/invoices/${invId}/`, undefined, !!invId);
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: async () => (await api.post("/sales-returns/create/", { invoice: invId, reason, refund_mode: mode, items: Object.entries(qty).filter(([, v]) => v > 0).map(([sale_item, v]) => ({ sale_item, qty: v })) })).data,
    onSuccess: (d) => { toast.success(`Return saved — refund ${money(d.refund_amount)}. Stock is in quarantine until inspected.`); qc.invalidateQueries(); onDone(); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="space-y-4">
      {!invId ? (
        <>
          <input className="input" autoFocus placeholder="Search invoice no., customer, medicine…" value={q} onChange={(e) => setQ(e.target.value)} />
          {list.isLoading ? <Spinner /> : <ul className="divide-y rounded-xl border">{list.data?.results.map((i) => <li key={i.id}><button className="flex w-full justify-between px-4 py-2.5 text-left text-sm hover:bg-brand-50" onClick={() => setInvId(i.id)}><span><b>{i.invoice_no}</b> · {i.customer_name}</span><span className="text-slate-500">{fmtDate(i.invoice_date)} · {money(i.total)}</span></button></li>)}</ul>}
        </>
      ) : !inv.data ? <Spinner /> : (
        <>
          <div className="text-sm">Invoice <b>{inv.data.invoice_no}</b> · {inv.data.customer_name} · {money(inv.data.total)} <button className="ml-2 text-brand-700 underline" onClick={() => { setInvId(""); setQty({}); }}>change</button></div>
          <table className="w-full text-sm"><thead className="text-left text-[11px] uppercase text-slate-500"><tr><th>Medicine</th><th>Batch</th><th>Sold</th><th>Already returned</th><th className="w-28">Return qty</th></tr></thead><tbody className="divide-y">
            {inv.data.items.map((i) => { const max = i.qty - i.returned_qty; return <tr key={i.id}><td className="py-2 font-medium">{i.medicine_name}</td><td>{i.batch_no}</td><td>{i.qty}</td><td>{i.returned_qty}</td><td><input type="number" min={0} max={max} disabled={max <= 0} className="input !py-1" value={qty[i.id] ?? ""} onChange={(e) => setQty((p) => ({ ...p, [i.id]: Math.min(max, Math.max(0, Number(e.target.value))) }))} /></td></tr>; })}
          </tbody></table>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Reason</label><select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></div>
            <div><label className="label">Refund mode</label><select className="input" value={mode} onChange={(e) => setMode(e.target.value)}>{["cash", "upi", "card", "bank"].map((r) => <option key={r} value={r}>{r.toUpperCase()}</option>)}</select></div>
          </div>
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Returned medicines go to <b>quarantine</b> and are not sellable until a pharmacist inspects and releases them.</p>
          <div className="flex justify-end"><Button loading={save.isPending} disabled={!Object.values(qty).some((v) => v > 0)} onClick={() => save.mutate()}>Create return</Button></div>
        </>
      )}
    </div>
  );
}

export default function Page() {
  const can = useAuth((s) => s.can);
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(0);
  return (
    <>
      <CrudPage key={n} title="Sales returns" subtitle="Customer returns — stock goes to quarantine for inspection" endpoint="sales-returns" module="returns" readOnly dateFilter={{ name: "return_date", label: "Date" }}
        headerActions={can("returns", "create") ? <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New return</Button> : undefined}
        columns={[{ key: "return_no", label: "Return no." }, { key: "return_date", label: "Date", kind: "date" }, { key: "invoice_no", label: "Invoice" }, { key: "customer_name", label: "Customer" }, { key: "reason", label: "Reason" },
          { key: "refund_amount", label: "Refund", render: (r) => <b>{money(r.refund_amount)}</b> }, { key: "credit_adjusted", label: "Set against due", render: (r) => money(r.credit_adjusted) }, { key: "refund_mode", label: "Mode", kind: "badge" }]} />
      <Modal open={open} title="New sales return" onClose={() => setOpen(false)} size="lg"><NewReturn onDone={() => { setOpen(false); setN((x) => x + 1); }} /></Modal>
    </>
  );
}
