"use client";
import { DocumentForm } from "@/components/forms/DocumentForm";
import { CrudPage } from "@/components/tables/CrudPage";
import { money, todayISO } from "@/lib/utils";

const num = (v: unknown) => Number(v) || 0;
export default function Page() {
  return <CrudPage title="Purchase orders" subtitle="Orders sent to suppliers" endpoint="purchase-orders" module="purchases" createLabel="New order" formSize="lg" wideForm
    columns={[{ key: "po_no", label: "PO no." }, { key: "order_date", label: "Date", kind: "date" }, { key: "supplier", label: "Supplier" }, { key: "expected_date", label: "Expected", kind: "date" }, { key: "total", label: "Total", render: (r) => money(r.total) }, { key: "status", label: "Status", kind: "badge" }]}
    filters={[{ name: "status", label: "Status", options: ["draft", "sent", "received", "cancelled"].map((v) => ({ value: v, label: v })) }]}
    renderForm={({ initial, done, cancel }) => (
      <DocumentForm endpoint="purchase-orders" initial={initial} onDone={done} onCancel={cancel} lineLabel="Medicines to order"
        header={[{ name: "supplier", label: "Supplier", type: "select", required: true, optionsFrom: { endpoint: "suppliers" } }, { name: "order_date", label: "Order date", type: "date", required: true, default: todayISO() }, { name: "expected_date", label: "Expected on", type: "date" },
          { name: "status", label: "Status", type: "select", default: "draft", options: ["draft", "sent", "received", "cancelled"].map((v) => ({ value: v, label: v })) }, { name: "note", label: "Note", full: true }]}
        lines={[{ name: "medicine", label: "Medicine", type: "select", required: true, optionsFrom: { endpoint: "medicines", params: { page_size: "500" } } }, { name: "qty", label: "Qty", type: "number", default: 1, width: "w-24" }, { name: "rate", label: "Rate (₹)", type: "number", width: "w-28" }]}
        amount={(l) => num(l.qty) * num(l.rate)} onLinePick={(f, row) => (f === "medicine" && row ? { rate: row.purchase_price } : {})} />
    )} />;
}
