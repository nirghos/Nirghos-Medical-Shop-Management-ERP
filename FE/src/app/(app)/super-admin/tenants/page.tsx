"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { useAuth } from "@/store/auth";

export default function Page() {
  const user = useAuth((s) => s.user);
  void user;
  return <CrudPage title="Pharmacy tenants" subtitle="Onboard a pharmacy: creates business, main branch, roles, owner login and a 14-day trial" endpoint="saas/tenants" module="settings" allowEdit={false} allowDelete={false} createLabel="Onboard pharmacy" wideForm
    columns={[{ key: "name", label: "Business" }, { key: "city", label: "City" }, { key: "email", label: "Owner email" }, { key: "plan", label: "Plan" }, { key: "subscription_status", label: "Subscription", kind: "badge" }, { key: "end_date", label: "Ends", kind: "date" }, { key: "branches", label: "Branches" }, { key: "users", label: "Users" }, { key: "status", label: "Status", kind: "badge" }]}
    fields={[{ name: "name", label: "Pharmacy name", required: true }, { name: "city", label: "City" }, { name: "phone", label: "Phone", type: "tel" }, { name: "plan", label: "Plan", type: "select", required: true, optionsFrom: { endpoint: "saas/plans" } },
      { name: "owner_name", label: "Owner name" }, { name: "owner_email", label: "Owner email (login)", type: "email", required: true }, { name: "owner_password", label: "Owner password", type: "password", required: true, min: 8 }]} />;
}
