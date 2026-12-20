"use client";
import { CrudPage } from "@/components/tables/CrudPage";

export default function Page() {
  return <CrudPage title="Schedule H1 / X registers" subtitle="Statutory dispensing records — H1 kept 3 years, Schedule X prescription copies 2 years" endpoint="schedule-register" module="compliance" readOnly dateFilter={{ name: "date", label: "Date" }}
    columns={[{ key: "date", label: "Date", kind: "date" }, { key: "schedule", label: "Sch.", kind: "badge" }, { key: "invoice_no", label: "Invoice" }, { key: "patient_name", label: "Patient" }, { key: "patient_age", label: "Age" }, { key: "prescriber_name", label: "Prescriber" },
      { key: "prescriber_registration_no", label: "Reg. no." }, { key: "medicine_name", label: "Drug" }, { key: "batch_no", label: "Batch" }, { key: "qty", label: "Qty" }, { key: "cancelled", label: "Cancelled", kind: "bool" }]}
    filters={[{ name: "schedule", label: "Schedule", options: [{ value: "H1", label: "H1" }, { value: "X", label: "X" }] }]} />;
}
