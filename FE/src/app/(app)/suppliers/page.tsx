"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { LedgerButton } from "@/components/common/LedgerModal";
import { money } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Suppliers" subtitle="Distributors and wholesalers you buy from" endpoint="suppliers" module="suppliers" wideForm
    columns={[{ key: "name", label: "Supplier" }, { key: "contact_person", label: "Contact" }, { key: "mobile", label: "Mobile" }, { key: "gstin", label: "GSTIN" }, { key: "drug_licence_no", label: "Drug licence" },
      { key: "outstanding", label: "Outstanding", render: (r) => <b className={Number(r.outstanding) > 0 ? "text-red-600" : ""}>{money(r.outstanding)}</b> }, { key: "status", label: "Status", kind: "badge" }]}
    rowActions={(r) => <LedgerButton endpoint="suppliers" id={r.id} name={String(r.name)} owes="We owe the supplier" />}
    fields={[{ name: "name", label: "Supplier name", required: true }, { name: "company_name", label: "Company name" }, { name: "contact_person", label: "Contact person" }, { name: "mobile", label: "Mobile", type: "tel" },
      { name: "email", label: "Email", type: "email" }, { name: "gstin", label: "GSTIN" }, { name: "drug_licence_no", label: "Drug licence number", help: "Required before purchase bills can be posted" }, { name: "state", label: "State", default: "Gujarat" },
      { name: "payment_terms", label: "Payment terms", default: "30 days" }, { name: "opening_balance", label: "Opening balance (₹)", type: "number", help: "Amount you owe at the start" }, { name: "bank_details", label: "Bank details", full: true },
      { name: "address", label: "Address", full: true }, { name: "status", label: "Status", type: "select", default: "active", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] }]} />;
}
