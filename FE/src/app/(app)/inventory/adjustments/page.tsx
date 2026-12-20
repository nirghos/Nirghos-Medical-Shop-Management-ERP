"use client";
import { CrudPage } from "@/components/tables/CrudPage";

export default function Page() {
  return <CrudPage title="Stock adjustments & audit" subtitle="Correct physical-count differences — approval needed before stock changes" endpoint="stock-adjustments" module="inventory" allowEdit={false} allowDelete={false} createLabel="New adjustment"
    columns={[{ key: "created_at", label: "Date", kind: "date" }, { key: "medicine_name", label: "Medicine" }, { key: "batch_no", label: "Batch" }, { key: "system_qty", label: "System qty" }, { key: "new_qty", label: "Counted qty" },
      { key: "difference", label: "Difference", render: (r) => <b className={Number(r.difference) < 0 ? "text-red-600" : "text-emerald-700"}>{Number(r.difference) > 0 ? "+" : ""}{String(r.difference)}</b> }, { key: "reason", label: "Reason", kind: "badge" }, { key: "status", label: "Status", kind: "badge" }, { key: "note", label: "Note" }]}
    filters={[{ name: "status", label: "Status", options: [{ value: "pending", label: "Pending" }, { value: "approved", label: "Approved" }, { value: "rejected", label: "Rejected" }] }]}
    actions={[{ label: "Approve", path: "approve", perm: "approve", when: (r) => r.status === "pending", confirm: "Apply this adjustment to stock?" }, { label: "Reject", path: "reject", perm: "approve", danger: true, when: (r) => r.status === "pending", confirm: "Reject this adjustment?" }]}
    fields={[{ name: "batch", label: "Batch", type: "select", required: true, optionsFrom: { endpoint: "batches", labelKey: "label", params: { view: "instock", page_size: "300" } } }, { name: "new_qty", label: "Counted / new quantity", type: "number", required: true, min: 0 },
      { name: "reason", label: "Reason", type: "select", default: "count", options: [{ value: "count", label: "Physical count difference" }, { value: "damaged", label: "Damaged" }, { value: "expired", label: "Expired – write off" }, { value: "theft", label: "Lost / theft" }, { value: "other", label: "Other" }] },
      { name: "note", label: "Note", full: true }]} />;
}
