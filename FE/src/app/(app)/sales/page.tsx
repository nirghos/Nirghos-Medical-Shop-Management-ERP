"use client";

import { Eye } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { CrudPage } from "@/components/tables/CrudPage";
import { InvoiceModal, type Invoice } from "@/components/sales/InvoicePrint";
import { api } from "@/lib/api";
import { errorMessage, fmtDateTime, money } from "@/lib/utils";

export default function Page() {
  const [inv, setInv] = useState<Invoice | null>(null);
  return (
    <>
      <CrudPage title="Sales invoices" subtitle="Finalised invoices cannot be edited — cancel (with a reason) or raise a sales return" endpoint="invoices" module="sales" readOnly dateFilter={{ name: "invoice_date", label: "Date" }}
        columns={[{ key: "invoice_no", label: "Invoice" }, { key: "created_at", label: "Date & time", render: (r) => fmtDateTime(r.created_at) }, { key: "customer_name", label: "Customer" }, { key: "payment_mode", label: "Payment", kind: "badge" },
          { key: "total", label: "Total", render: (r) => <b>{money(r.total)}</b> }, { key: "due_amount", label: "Due", render: (r) => (Number(r.due_amount) ? <b className="text-red-600">{money(r.due_amount)}</b> : "—") }, { key: "cashier", label: "Cashier" }, { key: "status", label: "Status", kind: "badge" }]}
        filters={[{ name: "status", label: "Status", options: [{ value: "final", label: "Final" }, { value: "cancelled", label: "Cancelled" }] }, { name: "payment_mode", label: "Payment", options: ["cash", "upi", "card", "split", "credit"].map((v) => ({ value: v, label: v.toUpperCase() })) }]}
        rowActions={(r) => <button title="View / print" aria-label="View invoice" className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-100" onClick={async () => { try { setInv((await api.get<Invoice>(`/invoices/${r.id}/`)).data); } catch (e) { toast.error(errorMessage(e)); } }}><Eye className="h-4 w-4" /></button>}
        actions={[{ label: "Cancel", path: "cancel", danger: true, perm: "view", when: (r) => r.status === "final", prompt: { field: "reason", label: "Reason for cancellation" }, confirm: "Cancel this invoice? Stock will be restored." }]} />
      <InvoiceModal inv={inv} onClose={() => setInv(null)} />
    </>
  );
}
