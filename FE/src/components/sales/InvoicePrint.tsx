"use client";

import { MessageCircle, Printer } from "lucide-react";
import { useState } from "react";
import { Button, Modal, Spinner } from "@/components/common/ui";
import { useGet } from "@/hooks/useGet";
import { fmtDate, fmtDateTime, money } from "@/lib/utils";

export interface Invoice {
  id: string; invoice_no: string; invoice_date: string; created_at: string; customer_name: string; status: string; branch_name: string; cashier: string; doctor_name: string; prescription_no: string;
  subtotal: number; discount: number; taxable: number; cgst: number; sgst: number; tax: number; round_off: number; total: number; paid_amount: number; due_amount: number; payment_mode: string; cancel_reason: string;
  items: { id: string; medicine_name: string; strength: string; batch_no: string; expiry_date: string; qty: number; mrp: number; rate: number; discount_pct: number; gst_rate: number; total: number; hsn_code: string; schedule: string; returned_qty: number }[];
  payments: { id: string; mode: string; amount: number; reference: string }[];
}
interface Biz { name: string; legal_name: string; address: string; city: string; phone: string; gstin: string; drug_licence_no: string; invoice_footer: string }

export function InvoiceDocument({ inv, size }: { inv: Invoice; size: "58" | "80" | "a4" }) {
  const { data: b } = useGet<Biz>("/settings/business/");
  const thermal = size !== "a4";
  return (
    <div id="printable" className={thermal ? `receipt receipt-${size} mx-auto p-2 text-[11px] leading-snug` : "mx-auto max-w-3xl bg-white p-6 text-sm text-black"}>
      <div className="text-center">
        <div className={thermal ? "text-sm font-bold uppercase" : "text-xl font-bold uppercase"}>{b?.legal_name || b?.name || "Pharmacy"}</div>
        <div>{inv.branch_name}</div>
        {b?.address && <div>{b.address}{b.city ? `, ${b.city}` : ""}</div>}
        {b?.phone && <div>Ph: {b.phone}</div>}
        <div>{b?.gstin && `GSTIN: ${b.gstin}`} {b?.drug_licence_no && ` · DL: ${b.drug_licence_no}`}</div>
        <div className="mt-1 font-bold">{inv.status === "cancelled" ? "*** CANCELLED ***" : "TAX INVOICE"}</div>
      </div>
      <div className="my-1 border-y border-dashed border-black py-1">
        <div className="flex justify-between"><span>Bill: <b>{inv.invoice_no}</b></span><span>{fmtDateTime(inv.created_at)}</span></div>
        <div>Customer: {inv.customer_name}</div>
        {inv.doctor_name && <div>Doctor: {inv.doctor_name} {inv.prescription_no && `· Rx ${inv.prescription_no}`}</div>}
      </div>
      <table className="w-full">
        <thead><tr className="border-b border-black text-left"><th>Item</th><th className="text-right">Qty</th><th className="text-right">Rate</th><th className="text-right">Amt</th></tr></thead>
        <tbody>
          {inv.items.map((i) => (
            <tr key={i.id} className="align-top"><td className="pr-1"><div className="font-semibold">{i.medicine_name} {i.strength}</div><div className="text-[10px]">B:{i.batch_no} E:{i.expiry_date?.slice(5, 7)}/{i.expiry_date?.slice(2, 4)} MRP {money(i.mrp)}{!thermal && ` · HSN ${i.hsn_code} · GST ${i.gst_rate}%`}</div></td>
              <td className="text-right">{i.qty}</td><td className="text-right">{Number(i.rate).toFixed(2)}</td><td className="text-right">{Number(i.total).toFixed(2)}</td></tr>
          ))}
        </tbody>
      </table>
      <div className="mt-1 space-y-0.5 border-t border-dashed border-black pt-1">
        <Row l="MRP total" v={inv.subtotal} /><Row l="Discount" v={-Number(inv.discount)} /><Row l="Taxable value" v={inv.taxable} /><Row l={`CGST`} v={inv.cgst} /><Row l={`SGST`} v={inv.sgst} />
        {Number(inv.round_off) !== 0 && <Row l="Round off" v={inv.round_off} />}
        <div className="flex justify-between border-t border-black pt-1 text-sm font-bold"><span>GRAND TOTAL</span><span>{money(inv.total, true)}</span></div>
        {inv.payments.map((p) => <Row key={p.id} l={`Paid (${p.mode.toUpperCase()})`} v={p.amount} />)}
        {Number(inv.due_amount) > 0 && <div className="flex justify-between font-bold"><span>DUE</span><span>{money(inv.due_amount, true)}</span></div>}
      </div>
      <div className="mt-2 text-center text-[10px]">{b?.invoice_footer || "Thank you! Get well soon."}</div>
      <div className="mt-1 text-center text-[10px]">Served by {inv.cashier} · Prices incl. GST</div>
    </div>
  );
}
function Row({ l, v }: { l: string; v: number }) {
  return <div className="flex justify-between"><span>{l}</span><span>{Number(v) < 0 ? "-" : ""}{money(Math.abs(Number(v)), true)}</span></div>;
}

export function InvoiceModal({ inv, onClose }: { inv: Invoice | null; onClose: () => void }) {
  const [size, setSize] = useState<"58" | "80" | "a4">("80");
  const wa = inv ? `https://wa.me/?text=${encodeURIComponent(`Invoice ${inv.invoice_no} dated ${fmtDate(inv.invoice_date)}\nTotal: ${money(inv.total, true)}\nThank you for shopping with us!`)}` : "#";
  return (
    <Modal open={!!inv} title={inv ? `Invoice ${inv.invoice_no}` : ""} onClose={onClose} size="lg">
      {!inv ? <Spinner /> : (
        <div>
          <div className="no-print mb-3 flex flex-wrap items-center gap-2">
            {(["58", "80", "a4"] as const).map((s) => <button key={s} onClick={() => setSize(s)} className={`chip ${size === s ? "chip-active" : ""}`}>{s === "a4" ? "A4" : `${s} mm`}</button>)}
            <div className="ml-auto flex gap-2">
              <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:border-brand-500"><MessageCircle className="h-4 w-4 text-emerald-600" /> WhatsApp</a>
              <Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</Button>
            </div>
          </div>
          <div className="max-h-[65vh] overflow-auto rounded-xl bg-slate-100 p-3"><div className="bg-white p-2"><InvoiceDocument inv={inv} size={size} /></div></div>
        </div>
      )}
    </Modal>
  );
}
