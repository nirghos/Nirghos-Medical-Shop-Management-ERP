"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { fmtDateTime } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Stock ledger" subtitle="Every stock movement — purchase, sale, return, adjustment, transfer" endpoint="stock-ledger" module="inventory" readOnly
    columns={[{ key: "created_at", label: "When", render: (r) => fmtDateTime(r.created_at) }, { key: "medicine", label: "Medicine" }, { key: "batch_no", label: "Batch" }, { key: "txn_type", label: "Transaction", kind: "badge" },
      { key: "qty_in", label: "IN", render: (r) => (Number(r.qty_in) ? <b className="text-emerald-700">+{String(r.qty_in)}</b> : "") }, { key: "qty_out", label: "OUT", render: (r) => (Number(r.qty_out) ? <b className="text-red-600">−{String(r.qty_out)}</b> : "") },
      { key: "balance", label: "Balance" }, { key: "ref_no", label: "Reference" }, { key: "user_name", label: "By" }]}
    filters={[{ name: "medicine", label: "Medicine", optionsFrom: { endpoint: "medicines" } },
      { name: "txn_type", label: "Type", options: ["purchase", "sale", "sale_return", "purchase_return", "adjustment", "transfer_in", "transfer_out", "cancel", "opening", "release", "write_off"].map((v) => ({ value: v, label: v.replace("_", " ") })) }]} />;
}
