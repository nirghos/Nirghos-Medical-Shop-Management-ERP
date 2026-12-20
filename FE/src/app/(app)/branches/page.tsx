"use client";
import { CrudPage } from "@/components/tables/CrudPage";

export default function Page() {
  return <CrudPage title="Branches" subtitle="Each branch has its own stock, sales, invoice series and licence" endpoint="branches" module="branches" wideForm
    columns={[{ key: "name", label: "Branch" }, { key: "code", label: "Code" }, { key: "city", label: "City" }, { key: "phone", label: "Phone" }, { key: "drug_licence_no", label: "Drug licence" }, { key: "invoice_prefix", label: "Invoice series" }, { key: "is_default", label: "Default", kind: "bool" }, { key: "status", label: "Status", kind: "badge" }]}
    fields={[{ name: "name", label: "Branch name", required: true }, { name: "code", label: "Code", required: true, help: "Letters / digits, e.g. NVR" }, { name: "manager_name", label: "Manager" }, { name: "phone", label: "Phone", type: "tel" },
      { name: "email", label: "Email", type: "email" }, { name: "city", label: "City" }, { name: "state", label: "State", default: "Gujarat" }, { name: "pincode", label: "Pincode" }, { name: "gstin", label: "GSTIN" },
      { name: "drug_licence_no", label: "Drug licence no." }, { name: "drug_licence_expiry", label: "Licence expiry", type: "date" }, { name: "invoice_prefix", label: "Invoice prefix", help: "e.g. NVR/ — defaults to code" },
      { name: "printer_width", label: "Receipt size", type: "select", default: "80", options: [{ value: "58", label: "58 mm thermal" }, { value: "80", label: "80 mm thermal" }, { value: "a4", label: "A4" }] },
      { name: "address", label: "Address", full: true }, { name: "receipt_footer", label: "Receipt footer", full: true }, { name: "is_default", label: "Default branch", type: "checkbox" },
      { name: "status", label: "Status", type: "select", default: "active", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] }]} />;
}
