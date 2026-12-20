"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { fmtDateTime } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Audit trail" subtitle="Who created, edited, approved or cancelled what" endpoint="audit-logs" module="audit" readOnly
    columns={[{ key: "created_at", label: "When", render: (r) => fmtDateTime(r.created_at) }, { key: "user_name", label: "User" }, { key: "action", label: "Action", kind: "badge" }, { key: "model", label: "Record" }, { key: "summary", label: "Summary" }, { key: "ip_address", label: "IP" }]}
    filters={[{ name: "action", label: "Action", options: ["create", "update", "delete", "approve"].map((v) => ({ value: v, label: v })) }]} />;
}
