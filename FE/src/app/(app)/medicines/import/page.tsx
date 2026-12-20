"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Card, PageHeader } from "@/components/common/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/utils";

const COLS = ["name", "sku", "generic_name", "brand", "strength", "dosage_form", "barcode", "hsn_code", "gst_rate", "mrp", "purchase_price", "sale_price", "schedule", "min_stock"];
function parseCsv(text: string) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const head = lines[0].split(",").map((h) => h.trim().toLowerCase());
  return lines.slice(1).map((l) => { const c = l.split(","); return Object.fromEntries(head.map((h, i) => [h, (c[i] ?? "").trim()])); });
}
export default function Page() {
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const imp = useMutation({ mutationFn: async () => (await api.post("/medicines/import/", { rows })).data as { created: number; skipped: number; errors: string[] }, onSuccess: (d) => { toast.success(`${d.created} added, ${d.skipped} duplicates skipped${d.errors.length ? `, ${d.errors.length} errors` : ""}`); setRows([]); }, onError: (e) => toast.error(errorMessage(e)) });
  return (
    <div className="max-w-4xl space-y-4">
      <PageHeader title="Import medicines" subtitle="Upload a CSV (save from Excel). Duplicates (same SKU) are skipped." />
      <Card className="space-y-3 p-5 text-sm">
        <p>Expected columns: <code className="rounded bg-slate-100 px-1">{COLS.join(", ")}</code></p>
        <input type="file" accept=".csv" className="input" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setRows(parseCsv(await f.text())); }} />
        {rows.length > 0 && <><p className="font-medium">{rows.length} rows ready. Preview:</p><div className="max-h-64 overflow-auto rounded-lg border"><table className="w-full text-xs"><thead className="bg-slate-50"><tr>{Object.keys(rows[0]).map((k) => <th key={k} className="px-2 py-1 text-left">{k}</th>)}</tr></thead><tbody>{rows.slice(0, 25).map((r, i) => <tr key={i} className="border-t">{Object.values(r).map((v, j) => <td key={j} className="px-2 py-1">{v}</td>)}</tr>)}</tbody></table></div>
          <Button loading={imp.isPending} onClick={() => imp.mutate()}>Import {rows.length} medicines</Button></>}
      </Card>
    </div>
  );
}
