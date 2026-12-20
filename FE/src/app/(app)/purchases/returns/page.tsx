"use client";
import { DocumentForm } from "@/components/forms/DocumentForm";
import { CrudPage } from "@/components/tables/CrudPage";
import { money, todayISO } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Purchase returns" subtitle="Return expired / damaged stock to the supplier — stock is deducted immediately" endpoint="purchase-returns" module="returns" allowEdit={false} allowDelete={false} createLabel="New purchase return" formSize="lg" wideForm
    columns={[{ key: "return_no", label: "Return no." }, { key: "return_date", label: "Date", kind: "date" }, { key: "supplier", label: "Supplier" }, { key: "reason", label: "Reason" }, { key: "total", label: "Credit value", render: (r) => <b>{money(r.total)}</b> }]}
    renderForm={({ done, cancel }) => (
      <DocumentForm endpoint="purchase-returns" initial={null} onDone={done} onCancel={cancel} lineLabel="Batches to return"
        header={[{ name: "supplier", label: "Supplier", type: "select", required: true, optionsFrom: { endpoint: "suppliers" } }, { name: "return_date", label: "Date", type: "date", required: true, default: todayISO() },
          { name: "reason", label: "Reason", type: "select", default: "Expired Product", options: ["Expired Product", "Near Expiry", "Damaged Product", "Wrong Medicine", "Other"].map((v) => ({ value: v, label: v })) }, { name: "note", label: "Note", full: true }]}
        lines={[{ name: "batch", label: "Batch", type: "select", required: true, optionsFrom: { endpoint: "batches", labelKey: "label", params: { view: "instock", page_size: "300" } }, width: "min-w-[320px]" }, { name: "qty", label: "Qty", type: "number", default: 1, width: "w-24" }, { name: "from_quarantine", label: "From quarantine", type: "checkbox" }]} />
    )} />;
}
