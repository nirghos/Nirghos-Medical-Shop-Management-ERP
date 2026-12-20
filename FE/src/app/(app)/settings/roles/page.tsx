"use client";
import { CrudPage } from "@/components/tables/CrudPage";

export default function Page() {
  return <CrudPage title="Roles & permissions" subtitle="Control exactly what each role can see and do" endpoint="roles" module="roles" wideForm
    columns={[{ key: "name", label: "Role" }, { key: "description", label: "Description" }, { key: "user_count", label: "Users" }, { key: "is_admin", label: "Full access", kind: "bool" }, { key: "is_system", label: "System", kind: "bool" }]}
    fields={[{ name: "name", label: "Role name", required: true }, { name: "home_page", label: "Opens on", type: "select", default: "dashboard", options: [{ value: "dashboard", label: "Dashboard" }, { value: "pos", label: "POS billing" }, { value: "inventory", label: "Inventory" }, { value: "purchases", label: "Purchase" }, { value: "prescriptions", label: "Prescriptions" }] },
      { name: "description", label: "Description", full: true }, { name: "is_admin", label: "Full access (owner)", type: "checkbox" }, { name: "permissions", label: "Permissions", type: "permissions" }]} />;
}
