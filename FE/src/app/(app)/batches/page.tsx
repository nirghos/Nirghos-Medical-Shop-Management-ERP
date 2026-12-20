"use client";
import { Badge } from "@/components/common/ui";
import { CrudPage } from "@/components/tables/CrudPage";
import { daysTone, expiryLabel, fmtDate, money, todayISO } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Batches" subtitle="Every lot of every medicine, with expiry and stock" endpoint="batches" module="batches" createLabel="Add batch" allowDelete={false} wideForm
    columns={[{ key: "medicine", label: "Medicine" }, { key: "batch_no", label: "Batch" }, { key: "expiry_date", label: "Expiry", render: (r) => <span>{fmtDate(r.expiry_date)} <Badge tone={daysTone(Number(r.days_to_expiry))}>{expiryLabel(Number(r.days_to_expiry))}</Badge></span> },
      { key: "qty", label: "Sellable" }, { key: "quarantine_qty", label: "Quarantine" }, { key: "mrp", label: "MRP", render: (r) => money(r.mrp) }, { key: "purchase_rate", label: "Cost", render: (r) => money(r.purchase_rate) },
      { key: "supplier", label: "Supplier" }, { key: "status", label: "Status", kind: "badge" }]}
    filters={[{ name: "medicine", label: "Medicine", optionsFrom: { endpoint: "medicines" } }, { name: "supplier", label: "Supplier", optionsFrom: { endpoint: "suppliers" } },
      { name: "status", label: "Status", options: [{ value: "active", label: "Active" }, { value: "quarantine", label: "Quarantine" }, { value: "recalled", label: "Recalled" }] }]}
    baseParams={{ view: "instock" }}
    actions={[{ label: "Recall", path: "recall", danger: true, perm: "approve", when: (r) => r.status !== "recalled", prompt: { field: "note", label: "Recall note" }, confirm: "Block this batch from sale (manufacturer recall)?" }]}
    fields={[{ name: "medicine", label: "Medicine", type: "select", required: true, optionsFrom: { endpoint: "medicines", params: { page_size: "500" } } }, { name: "batch_no", label: "Batch number", required: true },
      { name: "mfg_date", label: "Manufacturing date", type: "date" }, { name: "expiry_date", label: "Expiry date", type: "date", required: true }, { name: "qty", label: "Opening quantity", type: "number", default: "0", min: 0 },
      { name: "mrp", label: "MRP (₹)", type: "number", required: true }, { name: "purchase_rate", label: "Purchase rate (₹)", type: "number", required: true }, { name: "sale_rate", label: "Sale rate (₹)", type: "number", required: true },
      { name: "supplier", label: "Supplier", type: "select", optionsFrom: { endpoint: "suppliers" } }, { name: "rack", label: "Rack / shelf" }]} />;
}
