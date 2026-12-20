"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { fmtDateTime } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Login history" endpoint="login-logs" module="audit" readOnly
    columns={[{ key: "created_at", label: "When", render: (r) => fmtDateTime(r.created_at) }, { key: "username", label: "Username" }, { key: "success", label: "Result", render: (r) => (r.success ? "Success" : `Failed — ${r.reason}`) }, { key: "ip_address", label: "IP" }, { key: "user_agent", label: "Device" }]} />;
}
