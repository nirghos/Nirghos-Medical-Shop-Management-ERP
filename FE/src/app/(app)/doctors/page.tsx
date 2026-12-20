"use client";
import { CrudPage } from "@/components/tables/CrudPage";

export default function Page() {
  return <CrudPage title="Doctors" subtitle="Directory used for prescription records" endpoint="doctors" module="doctors"
    columns={[{ key: "name", label: "Doctor" }, { key: "registration_no", label: "Registration no." }, { key: "qualification", label: "Qualification" }, { key: "clinic_name", label: "Clinic" }, { key: "phone", label: "Phone" }, { key: "status", label: "Status", kind: "badge" }]}
    fields={[{ name: "name", label: "Doctor name", required: true }, { name: "registration_no", label: "Medical registration no." }, { name: "qualification", label: "Qualification" }, { name: "speciality", label: "Speciality" },
      { name: "clinic_name", label: "Clinic / hospital" }, { name: "phone", label: "Contact number", type: "tel" }, { name: "address", label: "Address", full: true }, { name: "notes", label: "Notes", full: true },
      { name: "status", label: "Status", type: "select", default: "active", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] }]} />;
}
