"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { LedgerButton } from "@/components/common/LedgerModal";
import { money } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Customers" subtitle="Patients & regular buyers" endpoint="customers" module="customers" wideForm
    columns={[{ key: "name", label: "Customer" }, { key: "mobile", label: "Mobile" }, { key: "total_purchase", label: "Total purchase", render: (r) => money(r.total_purchase) },
      { key: "outstanding", label: "Outstanding", render: (r) => <b className={Number(r.outstanding) > 0 ? "text-red-600" : ""}>{money(r.outstanding)}</b> }, { key: "credit_limit", label: "Credit limit", render: (r) => money(r.credit_limit) },
      { key: "refill_reminder_consent", label: "Refill reminders", kind: "bool" }]}
    rowActions={(r) => <LedgerButton endpoint="customers" id={r.id} name={String(r.name)} owes="Customer owes" />}
    fields={[{ name: "name", label: "Customer name", required: true }, { name: "mobile", label: "Mobile", type: "tel" }, { name: "email", label: "Email", type: "email" }, { name: "dob", label: "Date of birth", type: "date" },
      { name: "gstin", label: "GSTIN (if any)" }, { name: "credit_limit", label: "Credit limit (₹)", type: "number", help: "0 = no credit sales" }, { name: "opening_balance", label: "Opening balance (₹)", type: "number" },
      { name: "address", label: "Address", full: true }, { name: "refill_reminder_consent", label: "Customer agreed to refill reminders", type: "checkbox" }, { name: "marketing_consent", label: "Consent for offers / marketing", type: "checkbox" },
      { name: "notes", label: "Notes", full: true }]} />;
}
