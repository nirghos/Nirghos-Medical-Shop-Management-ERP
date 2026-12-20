"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { fmtDateTime } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Staff users" subtitle="Login accounts for your team" endpoint="users" module="users" wideForm
    columns={[{ key: "full_name", label: "Name" }, { key: "username", label: "Username" }, { key: "role_name", label: "Role" }, { key: "branch_name", label: "Branch" }, { key: "mobile", label: "Mobile" },
      { key: "last_login", label: "Last login", render: (r) => fmtDateTime(r.last_login) }, { key: "status", label: "Status", kind: "badge" }]}
    filters={[{ name: "role", label: "Role", optionsFrom: { endpoint: "roles" } }, { name: "branch", label: "Branch", optionsFrom: { endpoint: "branches" } }]}
    fields={[{ name: "first_name", label: "First name", required: true }, { name: "last_name", label: "Last name" }, { name: "username", label: "Username", required: true }, { name: "email", label: "Email", type: "email", required: true },
      { name: "mobile", label: "Mobile", type: "tel" }, { name: "role", label: "Role", type: "select", required: true, optionsFrom: { endpoint: "roles" } },
      { name: "branch", label: "Branch", type: "select", optionsFrom: { endpoint: "branches" }, help: "Leave empty for all branches" }, { name: "password", label: "Password", type: "password", help: "Min 8 chars. Leave blank to keep the current one." },
      { name: "pos_pin", label: "Quick PIN (4-6 digits)" }, { name: "status", label: "Status", type: "select", default: "active", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] }]} />;
}
