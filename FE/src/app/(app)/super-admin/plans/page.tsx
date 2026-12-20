"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { money } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Subscription plans" subtitle="Limits are enforced on the server" endpoint="saas/plans" module="settings" allowDelete={false}
    columns={[{ key: "name", label: "Plan" }, { key: "monthly_price", label: "Monthly", render: (r) => money(r.monthly_price) }, { key: "yearly_price", label: "Yearly", render: (r) => money(r.yearly_price) }, { key: "max_branches", label: "Branches" }, { key: "max_users", label: "Staff accounts" }, { key: "is_active", label: "Active", kind: "bool" }]}
    fields={[{ name: "name", label: "Plan name", required: true }, { name: "monthly_price", label: "Monthly price (₹)", type: "number" }, { name: "yearly_price", label: "Yearly price (₹)", type: "number" }, { name: "max_branches", label: "Max branches", type: "number" }, { name: "max_users", label: "Max staff accounts", type: "number" }, { name: "is_active", label: "Active", type: "checkbox", default: true }]} />;
}
