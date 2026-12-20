"use client";

import { History, Paperclip } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { DocumentForm } from "@/components/forms/DocumentForm";
import { Modal, Spinner } from "@/components/common/ui";
import { CrudPage } from "@/components/tables/CrudPage";
import { useGet } from "@/hooks/useGet";
import { api, mediaUrl } from "@/lib/api";
import { errorMessage, fmtDate, todayISO } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

function History_({ id }: { id: string }) {
  const { data } = useGet<{ date: string; invoice_no: string; medicine: string; batch: string; qty: number }[]>(`/prescriptions/${id}/dispensing/`);
  if (!data) return <Spinner />;
  return data.length ? <table className="w-full text-sm"><thead className="text-left text-[11px] uppercase text-slate-500"><tr><th>Date</th><th>Invoice</th><th>Medicine</th><th>Batch</th><th>Qty</th></tr></thead><tbody className="divide-y">{data.map((r, i) => <tr key={i}><td className="py-2">{fmtDate(r.date)}</td><td>{r.invoice_no}</td><td>{r.medicine}</td><td>{r.batch}</td><td>{r.qty}</td></tr>)}</tbody></table> : <p className="py-6 text-center text-sm text-slate-500">Nothing dispensed against this prescription yet.</p>;
}

export default function Page() {
  const [hist, setHist] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const target = useRef<string>("");
  const qc = useQueryClient();
  async function upload(f: File) {
    const fd = new FormData(); fd.append("file", f);
    try { await api.patch(`/prescriptions/${target.current}/`, fd); toast.success("Prescription scan uploaded"); qc.invalidateQueries({ queryKey: ["prescriptions"] }); } catch (e) { toast.error(errorMessage(e)); }
  }
  return (
    <>
      <input ref={file} type="file" accept="image/*,application/pdf" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = ""; }} />
      <CrudPage title="Prescriptions" subtitle="A qualified pharmacist must verify a prescription before restricted medicines (H / H1 / X) can be sold" endpoint="prescriptions" module="prescriptions" createLabel="Add prescription" formSize="xl" wideForm dateFilter={{ name: "prescription_date", label: "Date" }}
        columns={[{ key: "number", label: "Rx no." }, { key: "prescription_date", label: "Date", kind: "date" }, { key: "patient_name", label: "Patient" }, { key: "patient_age", label: "Age" }, { key: "doctor", label: "Doctor", render: (r) => String(r.doctor_label ?? r.doctor_name ?? "—") },
          { key: "file", label: "Scan", render: (r) => (r.file ? <a className="text-brand-700 underline" target="_blank" rel="noreferrer" href={mediaUrl(r.file) ?? "#"}>View</a> : "—") }, { key: "verified_by_name", label: "Verified by" }, { key: "status", label: "Status", kind: "badge" }]}
        filters={[{ name: "status", label: "Status", options: ["pending", "verified", "rejected", "fulfilled"].map((v) => ({ value: v, label: v })) }]}
        editWhen={(r) => r.status !== "verified" && r.status !== "fulfilled"} deleteWhen={(r) => r.status === "pending" || r.status === "rejected"}
        rowActions={(r) => (
          <>
            <button title="Attach scan" aria-label="Attach scan" className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/70" onClick={() => { target.current = r.id; file.current?.click(); }}><Paperclip className="h-4 w-4" /></button>
            <button title="Dispensing history" aria-label="Dispensing history" className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200/70" onClick={() => setHist(r.id)}><History className="h-4 w-4" /></button>
          </>
        )}
        actions={[{ label: "Verify", path: "verify", perm: "approve", when: (r) => r.status === "pending" || r.status === "rejected", confirm: "I have checked this prescription (doctor, patient, medicines, validity) and verify it." },
          { label: "Reject", path: "reject", perm: "approve", danger: true, when: (r) => r.status === "pending" || r.status === "verified", prompt: { field: "reason", label: "Reason" } }]}
        renderForm={({ initial, done, cancel }) => (
          <DocumentForm endpoint="prescriptions" initial={initial} onDone={done} onCancel={cancel} lineLabel="Prescribed medicines"
            header={[{ name: "patient_name", label: "Patient name", required: true }, { name: "patient_age", label: "Age", type: "number" }, { name: "patient_gender", label: "Gender", type: "select", options: ["Male", "Female", "Other"].map((v) => ({ value: v, label: v })) },
              { name: "patient_contact", label: "Patient contact" }, { name: "customer", label: "Link to customer", type: "select", optionsFrom: { endpoint: "customers" } }, { name: "prescription_date", label: "Prescription date", type: "date", required: true, default: todayISO() },
              { name: "doctor", label: "Doctor (directory)", type: "select", optionsFrom: { endpoint: "doctors" } }, { name: "doctor_name", label: "…or doctor name" }, { name: "doctor_registration_no", label: "Doctor reg. no." },
              { name: "patient_address", label: "Patient address", full: true }, { name: "notes", label: "Notes", full: true }]}
            lines={[{ name: "medicine", label: "Medicine", type: "select", required: true, optionsFrom: { endpoint: "medicines", params: { page_size: "500" } }, width: "min-w-[220px]" }, { name: "qty", label: "Qty", type: "number", default: 1, width: "w-20" }, { name: "dosage", label: "Dosage (e.g. 1-0-1)" }, { name: "duration", label: "Duration" }]}
            onLinePick={(f, row) => (f === "medicine" && row ? { medicine_name: row.name, strength: row.strength } : {})} />
        )} />
      <Modal open={!!hist} title="Dispensing history" onClose={() => setHist(null)}>{hist && <History_ id={hist} />}</Modal>
    </>
  );
}
