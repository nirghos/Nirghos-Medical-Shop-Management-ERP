"use client";

import { BookOpen } from "lucide-react";
import { useState } from "react";
import { Modal, Spinner } from "@/components/common/ui";
import { useGet } from "@/hooks/useGet";
import { fmtDate, money } from "@/lib/utils";

interface Ledger { supplier?: string; customer?: string; balance: number; rows: { date: string; type: string; ref: string; debit: number; credit: number; balance: number }[] }

function Body({ endpoint, id, owes }: { endpoint: string; id: string; owes: string }) {
  const { data, isLoading } = useGet<Ledger>(`/${endpoint}/${id}/ledger/`);
  if (isLoading || !data) return <Spinner />;
  return (
    <div>
      <div className="mb-3 rounded-xl bg-brand-50 px-4 py-3 text-sm dark:bg-slate-800">{owes}: <b className="text-lg">{money(Math.abs(data.balance))}</b> {data.balance < 0 ? "(advance)" : ""}</div>
      <div className="max-h-[55vh] overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-slate-50 text-left text-[11px] uppercase text-slate-500 dark:bg-slate-800"><tr><th className="px-3 py-2">Date</th><th>Type</th><th>Reference</th><th className="text-right">Debit</th><th className="text-right">Credit</th><th className="px-3 text-right">Balance</th></tr></thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.rows.map((r, i) => (
              <tr key={i}><td className="px-3 py-2">{fmtDate(r.date)}</td><td>{r.type}</td><td className="text-slate-500">{r.ref || "—"}</td><td className="text-right">{Number(r.debit) ? money(r.debit) : "—"}</td><td className="text-right">{Number(r.credit) ? money(r.credit) : "—"}</td><td className="px-3 text-right font-semibold">{money(r.balance)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LedgerButton({ endpoint, id, name, owes }: { endpoint: string; id: string; name: string; owes: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button title="Ledger" aria-label="Ledger" className="rounded-lg p-1.5 text-brand-700 hover:bg-brand-100" onClick={() => setOpen(true)}><BookOpen className="h-4 w-4" /></button>
      <Modal open={open} title={`Ledger — ${name}`} onClose={() => setOpen(false)} size="lg">{open && <Body endpoint={endpoint} id={id} owes={owes} />}</Modal>
    </>
  );
}
