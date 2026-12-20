"use client";

import { useQuery } from "@tanstack/react-query";
import { DocumentForm } from "@/components/forms/DocumentForm";
import { CrudPage } from "@/components/tables/CrudPage";
import { StatCard } from "@/components/common/ui";
import { api } from "@/lib/api";
import { compact, money, todayISO } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import { Banknote, FileClock, Truck, Wallet } from "lucide-react";

const num = (v: unknown) => Number(v) || 0;
export const PURCHASE_LINES = [
  { name: "medicine", label: "Medicine", type: "select" as const, required: true, optionsFrom: { endpoint: "medicines", params: { page_size: "500" } }, width: "min-w-[200px]" },
  { name: "batch_no", label: "Batch no.", width: "w-28" }, { name: "mfg_date", label: "Mfg", type: "date" as const, width: "w-36" }, { name: "expiry_date", label: "Expiry", type: "date" as const, width: "w-36" },
  { name: "qty", label: "Qty", type: "number" as const, default: 1, width: "w-20" }, { name: "free_qty", label: "Free", type: "number" as const, default: 0, width: "w-16" },
  { name: "rate", label: "Rate", type: "number" as const, width: "w-24" }, { name: "discount_pct", label: "Disc %", type: "number" as const, default: 0, width: "w-16" }, { name: "gst_rate", label: "GST %", type: "number" as const, default: 12, width: "w-16" },
  { name: "mrp", label: "MRP", type: "number" as const, width: "w-24" }, { name: "sale_rate", label: "Sale rate", type: "number" as const, width: "w-24" },
];

export default function Page() {
  const can = useAuth((s) => s.can);
  const sum = useQuery({ queryKey: ["purchase-summary"], queryFn: async () => (await api.get("/purchase-bills/summary/")).data as Record<string, number>, enabled: can("purchases", "view") });
  return (
    <div>
      {sum.data && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total purchase" value={compact(sum.data.total_purchase)} hint={`${sum.data.bills} posted bills`} icon={<Truck />} tone="navy" />
          <StatCard label="This month" value={compact(sum.data.this_month)} icon={<Banknote />} tone="green" />
          <StatCard label="Unpaid to suppliers" value={compact(sum.data.unpaid)} hint={`Paid ${compact(sum.data.paid)}`} icon={<Wallet />} tone="red" />
          <StatCard label="Awaiting approval" value={sum.data.pending_approval} icon={<FileClock />} tone="amber" />
        </div>
      )}
      <CrudPage title="Purchase bills" subtitle="Posting a bill creates batch-wise stock automatically" endpoint="purchase-bills" module="purchases" createLabel="New purchase entry" formSize="xl" wideForm dateFilter={{ name: "bill_date", label: "Bill date" }}
        columns={[{ key: "entry_no", label: "Entry" }, { key: "bill_date", label: "Date", kind: "date" }, { key: "supplier", label: "Supplier" }, { key: "bill_no", label: "Supplier invoice" }, { key: "total", label: "Total", render: (r) => <b>{money(r.total)}</b> },
          { key: "paid_amount", label: "Paid", render: (r) => money(r.paid_amount) }, { key: "payment_status", label: "Payment", kind: "badge" }, { key: "status", label: "Status", kind: "badge" }]}
        filters={[{ name: "supplier", label: "Supplier", optionsFrom: { endpoint: "suppliers" } }, { name: "status", label: "Status", options: ["draft", "pending", "posted", "cancelled"].map((v) => ({ value: v, label: v })) }]}
        editWhen={(r) => r.status === "draft" || r.status === "pending"} deleteWhen={(r) => r.status !== "posted"}
        actions={[
          { label: "Post to stock", path: "post", perm: "approve", when: (r) => r.status === "draft" || r.status === "pending", prompt: { field: "paid_amount", label: "Amount paid now (₹) — enter 0 if on credit" }, confirm: "Post this bill? Batch-wise stock will increase." },
          { label: "Cancel", path: "cancel", perm: "approve", danger: true, when: (r) => r.status !== "cancelled", confirm: "Cancel this bill? Any stock it added will be removed." },
        ]}
        renderForm={({ initial, done, cancel }) => (
          <DocumentForm endpoint="purchase-bills" initial={initial} onDone={done} onCancel={cancel} lineLabel="Medicines purchased" submitLabel="Save as draft"
            header={[{ name: "supplier", label: "Supplier", type: "select", required: true, optionsFrom: { endpoint: "suppliers", params: { page_size: "300" } } }, { name: "bill_no", label: "Supplier invoice no.", required: true },
              { name: "bill_date", label: "Invoice date", type: "date", required: true, default: todayISO() }, { name: "due_date", label: "Due date", type: "date" }, { name: "note", label: "Note" }]}
            lines={PURCHASE_LINES}
            amount={(l) => num(l.qty) * num(l.rate) * (1 - num(l.discount_pct) / 100) * (1 + num(l.gst_rate) / 100)}
            onLinePick={(field, row) => (field === "medicine" && row ? { rate: row.purchase_price, mrp: row.mrp, sale_rate: row.sale_price || row.mrp, gst_rate: row.gst_rate } : {})} />
        )} />
    </div>
  );
}
