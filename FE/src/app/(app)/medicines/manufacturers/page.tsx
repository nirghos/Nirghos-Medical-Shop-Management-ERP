"use client";
import { CrudPage } from "@/components/tables/CrudPage";

export default function Page() {
  return <CrudPage title="Manufacturers" endpoint="manufacturers" module="medicines" columns={[{ key: "name", label: "Company" }, { key: "gstin", label: "GSTIN" }, { key: "phone", label: "Phone" }, { key: "email", label: "Email" }, { key: "address", label: "Address" }]}
    fields={[{ name: "name", label: "Company name", required: true }, { name: "gstin", label: "GSTIN" }, { name: "phone", label: "Phone", type: "tel" }, { name: "email", label: "Email", type: "email" }, { name: "address", label: "Address", full: true }]} />;
}
