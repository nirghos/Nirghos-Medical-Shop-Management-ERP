"use client";
import { DocumentForm } from "@/components/forms/DocumentForm";
import { CrudPage } from "@/components/tables/CrudPage";
import { todayISO } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Stock transfers" subtitle="Move batches between branches. Create the transfer while working in the sending branch." endpoint="transfers" module="transfers" allowEdit={false} allowDelete={false} createLabel="New transfer" formSize="lg" wideForm dateFilter={{ name: "transfer_date", label: "Date" }}
    columns={[{ key: "transfer_no", label: "Transfer" }, { key: "transfer_date", label: "Date", kind: "date" }, { key: "from_branch_name", label: "From" }, { key: "to_branch_name", label: "To" }, { key: "items", label: "Items", render: (r) => String((r.items as unknown[])?.length ?? 0) }, { key: "status", label: "Status", kind: "badge" }]}
    filters={[{ name: "status", label: "Status", options: [{ value: "in_transit", label: "In transit" }, { value: "received", label: "Received" }, { value: "cancelled", label: "Cancelled" }] }]}
    actions={[{ label: "Receive", path: "receive", when: (r) => r.status === "in_transit", confirm: "Confirm all items were received in full? (Shortfalls can be recorded via support.)" }, { label: "Cancel", path: "cancel", perm: "approve", danger: true, when: (r) => r.status === "in_transit", confirm: "Cancel and return stock to the sending branch?" }]}
    renderForm={({ done, cancel }) => (
      <DocumentForm endpoint="transfers" initial={null} onDone={done} onCancel={cancel} lineLabel="Batches to transfer"
        header={[{ name: "from_branch", label: "From branch", type: "select", required: true, optionsFrom: { endpoint: "branches" } }, { name: "to_branch", label: "To branch", type: "select", required: true, optionsFrom: { endpoint: "branches" } },
          { name: "transfer_date", label: "Date", type: "date", required: true, default: todayISO() }, { name: "note", label: "Note", full: true }]}
        lines={[{ name: "batch", label: "Batch (from current branch)", type: "select", required: true, optionsFrom: { endpoint: "batches", labelKey: "label", params: { view: "sellable", page_size: "300" } }, width: "min-w-[320px]" }, { name: "qty", label: "Qty", type: "number", default: 1, width: "w-24" }]} />
    )} />;
}
