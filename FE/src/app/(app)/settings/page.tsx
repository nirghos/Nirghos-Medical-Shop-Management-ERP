"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Card, ErrorState, PageHeader, Spinner } from "@/components/common/ui";
import { FormBuilder, type FieldDef } from "@/components/forms/FormBuilder";
import { NoAccess } from "@/components/tables/CrudPage";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import type { Row } from "@/types";

const YN = [{ value: "true", label: "Yes" }, { value: "false", label: "No" }];
const FIELDS: FieldDef[] = [
  { name: "name", label: "Business name", required: true }, { name: "legal_name", label: "Legal name" }, { name: "tagline", label: "Tagline" }, { name: "phone", label: "Phone", type: "tel" }, { name: "email", label: "Email", type: "email" },
  { name: "website", label: "Website" }, { name: "address", label: "Address", full: true }, { name: "city", label: "City" }, { name: "state", label: "State" }, { name: "pincode", label: "Pincode" },
  { name: "gstin", label: "GSTIN" }, { name: "pan", label: "PAN" }, { name: "drug_licence_no", label: "Drug licence number(s)" }, { name: "drug_licence_expiry", label: "Licence valid till", type: "date" },
  { name: "gst_scheme", label: "GST scheme", type: "select", options: [{ value: "regular", label: "Regular (tax invoice)" }, { value: "composition", label: "Composition" }, { value: "unregistered", label: "Not registered" }] },
  { name: "invoice_prefix", label: "Invoice prefix" }, { name: "invoice_footer", label: "Invoice footer", full: true }, { name: "financial_year_start", label: "Financial year starts (month no.)", type: "number", min: 1 },
  { name: "near_expiry_days", label: "Near-expiry window (days)", type: "number", min: 1 }, { name: "block_near_expiry_days", label: "Block billing within N days of expiry", type: "number", min: 0, help: "0 = only expired batches are blocked" },
  { name: "max_discount_pct", label: "Max cashier discount (%)", type: "number", min: 0 },
  { name: "stock_valuation_method", label: "Stock valuation", type: "select", options: [{ value: "weighted", label: "Weighted average" }, { value: "fifo", label: "FIFO" }, { value: "last", label: "Last purchase rate" }] },
  { name: "round_off_bills", label: "Round off bills to nearest rupee", type: "checkbox" }, { name: "allow_negative_stock", label: "Allow negative stock (not recommended)", type: "checkbox" },
];

export default function Page() {
  const can = useAuth((s) => s.can);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["biz-settings"], queryFn: async () => (await api.get<Row>("/settings/business/")).data, enabled: can("settings", "view") });
  const save = useMutation({ mutationFn: async (v: Record<string, unknown>) => (await api.patch("/settings/business/", v)).data, onSuccess: () => { toast.success("Settings saved"); qc.invalidateQueries(); }, onError: (e) => toast.error(errorMessage(e)) });
  if (!can("settings", "view")) return <NoAccess />;
  return (
    <div>
      <PageHeader title="Business settings" subtitle="Pharmacy profile, tax, invoice and stock rules" />
      <Card className="p-5">{q.isLoading ? <Spinner /> : q.isError || !q.data ? <ErrorState text={errorMessage(q.error)} /> : can("settings", "edit") ? <FormBuilder fields={FIELDS} initial={q.data} submitting={save.isPending} onCancel={() => q.refetch()} onSubmit={(v) => save.mutate(v)} /> : <p className="text-sm text-slate-500">You can view but not change settings.</p>}</Card>
    </div>
  );
}
