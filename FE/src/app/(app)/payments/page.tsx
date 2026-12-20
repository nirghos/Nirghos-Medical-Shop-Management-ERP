"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { money, todayISO } from "@/lib/utils";

const MODES = ["cash", "upi", "card", "bank", "cheque"].map((v) => ({ value: v, label: v.toUpperCase() }));
export default function Page() {
  return <CrudPage title="Payments" subtitle="Receipts from customers and payments to suppliers" endpoint="payments" module="payments" dateFilter={{ name: "date", label: "Date" }}
    columns={[{ key: "date", label: "Date", kind: "date" }, { key: "direction", label: "Type", render: (r) => (r.direction === "in" ? "Received" : "Paid") }, { key: "party", label: "Party", render: (r) => String(r.supplier_label ?? r.customer_label ?? "—") },
      { key: "mode", label: "Mode", kind: "badge" }, { key: "reference", label: "Reference" }, { key: "amount", label: "Amount", render: (r) => <b className={r.direction === "in" ? "text-emerald-700" : "text-red-600"}>{money(r.amount)}</b> }]}
    filters={[{ name: "direction", label: "Type", options: [{ value: "in", label: "Received" }, { value: "out", label: "Paid" }] }, { name: "mode", label: "Mode", options: MODES }]}
    createLabel="Record payment" allowEdit={false}
    fields={[{ name: "direction", label: "Type", type: "select", required: true, default: "out", options: [{ value: "out", label: "Paid to supplier" }, { value: "in", label: "Received from customer" }] },
      { name: "date", label: "Date", type: "date", required: true, default: todayISO() }, { name: "supplier", label: "Supplier (if paid)", type: "select", optionsFrom: { endpoint: "suppliers" } }, { name: "customer", label: "Customer (if received)", type: "select", optionsFrom: { endpoint: "customers" } },
      { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 0 }, { name: "mode", label: "Mode", type: "select", default: "cash", options: MODES }, { name: "reference", label: "Reference / UTR / cheque no." }, { name: "note", label: "Note", full: true }]} />;
}
