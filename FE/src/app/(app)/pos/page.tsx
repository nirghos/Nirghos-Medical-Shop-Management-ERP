"use client";

import MedArt from "@/components/common/MedArt";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, Banknote, CreditCard, Minus, Pause, Pill, Play, Plus, QrCode, Search, ShieldAlert, Trash2, UserRound, Wallet, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Badge, Button, Modal, Spinner } from "@/components/common/ui";
import { NoAccess } from "@/components/tables/CrudPage";
import { InvoiceModal, type Invoice } from "@/components/sales/InvoicePrint";
import { api } from "@/lib/api";
import { daysTone, errorMessage, expiryLabel, fmtDate, money, uid } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import type { Paginated, Row } from "@/types";

interface PBatch { id: string; batch_no: string; expiry_date: string; qty: number; mrp: number; rate: number; near_expiry: boolean; rack: string }
interface PMed { id: string; name: string; generic_name: string; sku: string; barcode: string; schedule: string; dosage_form?: string; restricted: boolean; gst_rate: number; mrp: number; rack: string; available: number; batches: PBatch[]; cold_storage: boolean }
interface Line { key: string; med: PMed; qty: number; batch: string; disc: number }

const lineRate = (l: Line) => (l.batch ? l.med.batches.find((b) => b.id === l.batch)?.rate : l.med.batches[0]?.rate) ?? l.med.mrp;
const lineTotal = (l: Line) => Math.round(l.qty * Number(lineRate(l)) * (1 - l.disc / 100) * 100) / 100;

export default function PosPage() {
  const can = useAuth((s) => s.can);
  const user = useAuth((s) => s.user);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [dq, setDq] = useState("");
  const [cart, setCart] = useState<Line[]>([]);
  const [customer, setCustomer] = useState<{ id: string; name: string } | null>(null);
  const [custOpen, setCustOpen] = useState(false);
  const [custQ, setCustQ] = useState("");
  const [rx, setRx] = useState("");
  const [mode, setMode] = useState<"cash" | "upi" | "card" | "credit" | "split">("cash");
  const [split, setSplit] = useState({ cash: "", upi: "", card: "" });
  const [heldOpen, setHeldOpen] = useState(false);
  const [done, setDone] = useState<Invoice | null>(null);
  const keyRef = useRef(uid());
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => { const t = setTimeout(() => setDq(q.trim()), 180); return () => clearTimeout(t); }, [q]);
  const results = useQuery({ queryKey: ["pos-search", dq], queryFn: async () => (await api.get<{ results: PMed[] }>("/pos/search/", { params: { q: dq } })).data.results, enabled: can("pos", "view"), placeholderData: (p) => p });
  const custs = useQuery({ queryKey: ["pos-cust", custQ], enabled: custOpen, queryFn: async () => (await api.get<Paginated<Row>>("/customers/", { params: { search: custQ || undefined, page_size: 8 } })).data.results });
  const needsRx = cart.some((l) => l.med.restricted);
  const rxList = useQuery({ queryKey: ["pos-rx", customer?.id], enabled: needsRx, queryFn: async () => (await api.get<Paginated<Row>>("/prescriptions/", { params: { status: "verified", customer: customer?.id, page_size: 30 } })).data.results });
  const held = useQuery({ queryKey: ["held-bills"], enabled: heldOpen, queryFn: async () => (await api.get<Paginated<Row>>("/held-bills/")).data.results });

  const add = (m: PMed) => {
    if (m.available <= 0) return toast.error(`${m.name} is out of stock`);
    setCart((c) => {
      const ex = c.find((l) => l.med.id === m.id && !l.batch);
      if (ex) return c.map((l) => (l === ex ? { ...l, qty: Math.min(l.qty + 1, m.available) } : l));
      return [...c, { key: uid(), med: m, qty: 1, batch: "", disc: 0 }];
    });
  };
  const patch = (key: string, p: Partial<Line>) => setCart((c) => c.map((l) => (l.key === key ? { ...l, ...p } : l)));

  const totals = useMemo(() => {
    const mrp = cart.reduce((s, l) => s + l.qty * Number(lineRate(l)), 0);
    const total = cart.reduce((s, l) => s + lineTotal(l), 0);
    const tax = cart.reduce((s, l) => { const t = lineTotal(l); return s + t - t / (1 + Number(l.med.gst_rate) / 100); }, 0);
    const rounded = Math.round(total);
    return { mrp, disc: mrp - total, tax, total, rounded, round: rounded - total };
  }, [cart]);

  const payments = () => {
    if (mode === "split") return (["cash", "upi", "card"] as const).filter((m) => Number(split[m]) > 0).map((m) => ({ mode: m, amount: Number(split[m]) }));
    if (mode === "credit") return [];
    return [{ mode, amount: totals.rounded }];
  };
  const splitPaid = Number(split.cash || 0) + Number(split.upi || 0) + Number(split.card || 0);

  const pay = useMutation({
    mutationFn: async () => (await api.post<Invoice>("/pos/checkout/", {
      items: cart.map((l) => ({ medicine: l.med.id, batch: l.batch || undefined, qty: l.qty, discount_pct: l.disc })), customer: customer?.id, prescription: needsRx ? rx || undefined : undefined,
      payments: mode === "credit" ? [{ mode: "credit", amount: 0 }] : payments(), idempotency_key: keyRef.current,
    })).data,
    onSuccess: (inv) => { toast.success(`Bill ${inv.invoice_no} saved`); setDone(inv); setCart([]); setRx(""); setCustomer(null); setSplit({ cash: "", upi: "", card: "" }); setMode("cash"); keyRef.current = uid(); qc.invalidateQueries({ queryKey: ["pos-search"] }); setQ(""); search.current?.focus(); },
    onError: (e) => toast.error(errorMessage(e), { duration: 7000 }),
  });
  const hold = useMutation({
    mutationFn: async () => api.post("/held-bills/", { label: customer?.name || `Bill ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`, customer_name: customer?.name ?? "", payload: { cart, customer } }),
    onSuccess: () => { toast.success("Bill put on hold"); setCart([]); setCustomer(null); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const resume = async (h: Row) => {
    const p = h.payload as { cart: Line[]; customer: { id: string; name: string } | null };
    setCart(p.cart); setCustomer(p.customer); setHeldOpen(false);
    await api.delete(`/held-bills/${h.id}/`).catch(() => {});
  };

  const canPay = cart.length > 0 && !pay.isPending && !(mode === "split" && splitPaid <= 0) && !(needsRx && !rx);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") { e.preventDefault(); search.current?.focus(); }
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && canPay) { e.preventDefault(); pay.mutate(); }
    };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  });

  if (!can("pos", "view")) return <NoAccess />;
  const onEnter = () => { const r = results.data ?? []; const exact = r.find((m) => m.barcode && m.barcode === q.trim()) ?? (r.length === 1 ? r[0] : null); if (exact) { add(exact); setQ(""); } };

  return (
    <div className="flex h-screen flex-col bg-cream dark:bg-[#0b1624]">
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[#e3eaf3] bg-white px-4 dark:border-slate-800 dark:bg-slate-900">
        <Link href="/dashboard" className="rounded-lg p-2 hover:bg-slate-100" aria-label="Back to dashboard"><ArrowLeft className="h-5 w-5" /></Link>
        <Image src="/logo.svg" alt="" width={28} height={28} className="rounded-lg" />
        <div className="font-display text-sm font-extrabold text-navy">NIRGHOS PHARMACY <span className="text-brand-600">POS</span></div>
        <div className="ml-4 hidden text-xs text-slate-500 md:block">F2 search · Enter add · Ctrl+Enter pay</div>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <Button variant="secondary" size="sm" onClick={() => setHeldOpen(true)}><Play className="h-4 w-4" /> Held bills</Button>
          <span className="hidden rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-800 sm:inline">{user?.first_name || user?.username}</span>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 gap-3 p-3 lg:grid-cols-[1fr_450px]">
        {/* search + catalogue */}
        <section className="flex min-h-0 flex-col rounded-2xl border border-[#e3eaf3] bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative">
            <Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" />
            <input ref={search} autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && onEnter()} placeholder="Search medicine, generic name or scan barcode…" aria-label="Search medicine"
              className="input !rounded-xl !py-3 pl-12 text-base" />
            <QrCode className="absolute right-4 top-3.5 h-5 w-5 text-slate-300" />
          </div>
          <div className="mt-3 min-h-0 flex-1 overflow-y-auto pr-1">
            {results.isLoading ? <Spinner /> : !results.data?.length ? <div className="py-16 text-center text-slate-500">No medicine found for “{q}”.</div> : (
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                {[...results.data].sort((a, b) => Number(b.available > 0) - Number(a.available > 0)).map((m) => {
                  const b = m.batches[0]; const days = b ? Math.ceil((new Date(b.expiry_date).getTime() - Date.now()) / 86400000) : 0;
                  return (
                    <button key={m.id} onClick={() => add(m)} disabled={m.available <= 0}
                      className="group rounded-xl border border-slate-200 p-3 text-left transition hover:-translate-y-0.5 hover:border-brand-500 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5"><MedArt form={m.dosage_form} name={m.name} size={40} /><div className="min-w-0"><div className="truncate font-semibold text-navy dark:text-white">{m.name}</div><div className="truncate text-xs text-slate-500">{m.generic_name || m.sku}</div></div></div>
                        {m.schedule !== "none" && <Badge tone={m.schedule === "H" ? "amber" : "red"} dot={false}>Sch {m.schedule}</Badge>}
                      </div>
                      <div className="mt-2 flex items-end justify-between">
                        <div><div className="text-lg font-bold">{money(b?.rate ?? m.mrp)}</div><div className="text-[11px] text-slate-500">MRP {money(m.mrp)} · GST {m.gst_rate}%</div></div>
                        <div className="text-right"><div className={`text-xs font-semibold ${m.available <= 0 ? "text-red-600" : m.available < 10 ? "text-amber-600" : "text-emerald-700"}`}>{m.available <= 0 ? "Out of stock" : `${m.available} in stock`}</div>
                          {b && <div className="text-[11px]"><Badge tone={daysTone(days)} dot={false}>Exp {fmtDate(b.expiry_date)}</Badge></div>}</div>
                      </div>
                      {m.rack && <div className="mt-1 text-[11px] text-slate-400">Rack {m.rack}</div>}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* cart */}
        <aside className="flex min-h-0 flex-col rounded-2xl border border-[#e3eaf3] bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 border-b border-slate-100 p-3 dark:border-slate-800">
            <div className="relative flex-1">
              <button onClick={() => setCustOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-left text-sm hover:border-brand-500"><UserRound className="h-4 w-4 text-slate-400" /><span className={customer ? "font-medium" : "text-slate-500"}>{customer?.name ?? "Walk-in customer"}</span>
                {customer && <X className="ml-auto h-4 w-4 text-slate-400" onClick={(e) => { e.stopPropagation(); setCustomer(null); setRx(""); }} />}</button>
              {custOpen && (
                <div className="absolute z-20 mt-1 w-full rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                  <input autoFocus className="input mb-1" placeholder="Name or mobile…" value={custQ} onChange={(e) => setCustQ(e.target.value)} />
                  {(custs.data ?? []).map((c) => <button key={c.id} className="flex w-full justify-between rounded px-2 py-1.5 text-left text-sm hover:bg-brand-50" onClick={() => { setCustomer({ id: c.id, name: String(c.name) }); setCustOpen(false); setCustQ(""); }}><span>{String(c.name)}</span><span className="text-slate-400">{String(c.mobile ?? "")}</span></button>)}
                  {custs.data?.length === 0 && <div className="px-2 py-2 text-xs text-slate-500">No match — add the customer from Parties → Customers.</div>}
                </div>
              )}
            </div>
            <Button variant="secondary" size="sm" disabled={!cart.length || hold.isPending} onClick={() => hold.mutate()}><Pause className="h-4 w-4" /> Hold</Button>
            <Button variant="ghost" size="sm" disabled={!cart.length} onClick={() => { setCart([]); setRx(""); }}><Trash2 className="h-4 w-4" /></Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {!cart.length ? <div className="grid h-full place-items-center p-8 text-center text-slate-400"><div><Pill className="mx-auto mb-2 h-10 w-10" />Scan a barcode or pick a medicine to start the bill.</div></div> : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {cart.map((l) => (
                  <li key={l.key} className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0"><div className="truncate text-sm font-semibold">{l.med.name} {l.med.restricted && <ShieldAlert className="inline h-3.5 w-3.5 text-amber-600" />}</div>
                        <div className="text-[11px] text-slate-500">{money(lineRate(l))} × {l.qty}{l.disc ? ` − ${l.disc}%` : ""}</div></div>
                      <div className="text-right text-sm font-bold">{money(lineTotal(l), true)}</div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <div className="flex items-center rounded-lg border border-slate-200">
                        <button aria-label="Decrease" className="p-2" onClick={() => l.qty <= 1 ? setCart((c) => c.filter((x) => x.key !== l.key)) : patch(l.key, { qty: l.qty - 1 })}><Minus className="h-3.5 w-3.5" /></button>
                        <input aria-label="Quantity" className="w-12 border-x border-slate-200 py-1 text-center text-sm font-semibold outline-none" type="number" min={1} value={l.qty} onChange={(e) => patch(l.key, { qty: Math.max(1, Math.min(Number(e.target.value) || 1, l.batch ? l.med.batches.find((b) => b.id === l.batch)?.qty ?? 9999 : l.med.available)) })} />
                        <button aria-label="Increase" className="p-2" onClick={() => patch(l.key, { qty: Math.min(l.qty + 1, l.batch ? l.med.batches.find((b) => b.id === l.batch)?.qty ?? 9999 : l.med.available) })}><Plus className="h-3.5 w-3.5" /></button>
                      </div>
                      <select aria-label="Batch" className="input !w-auto !py-1.5 !text-xs" value={l.batch} onChange={(e) => patch(l.key, { batch: e.target.value })}>
                        <option value="">Auto (FEFO)</option>
                        {l.med.batches.map((b) => <option key={b.id} value={b.id}>{b.batch_no} · {fmtDate(b.expiry_date)} · {b.qty}</option>)}
                      </select>
                      <label className="flex items-center gap-1 text-xs text-slate-500">Disc <input aria-label="Discount percent" type="number" min={0} max={100} className="input !w-14 !py-1 !text-xs" value={l.disc || ""} onChange={(e) => patch(l.key, { disc: Math.min(100, Math.max(0, Number(e.target.value))) })} />%</label>
                      <button aria-label="Remove" className="ml-auto rounded p-1.5 text-red-500 hover:bg-red-50" onClick={() => setCart((c) => c.filter((x) => x.key !== l.key))}><X className="h-4 w-4" /></button>
                    </div>
                    {l.med.batches[0] && !l.batch && l.med.batches[0].near_expiry && <div className="mt-1 flex items-center gap-1 text-[11px] text-amber-700"><AlertTriangle className="h-3 w-3" /> Nearest batch {expiryLabel(Math.ceil((new Date(l.med.batches[0].expiry_date).getTime() - Date.now()) / 86400000))}</div>}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {needsRx && (
            <div className="border-t border-amber-200 bg-amber-50 p-3 text-sm">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-900"><ShieldAlert className="h-4 w-4" /> Prescription required (Schedule H / H1 / X)</div>
              <select className="input" aria-label="Prescription" value={rx} onChange={(e) => setRx(e.target.value)}>
                <option value="">— Select a verified prescription —</option>
                {(rxList.data ?? []).map((r) => <option key={r.id} value={r.id}>{String(r.number)} · {String(r.patient_name)} · {fmtDate(r.prescription_date)}</option>)}
              </select>
              {rxList.data?.length === 0 && <p className="mt-1 text-xs text-amber-800">No verified prescription{customer ? ` for ${customer.name}` : ""}. Ask the pharmacist to add &amp; verify one under Prescriptions.</p>}
            </div>
          )}

          <div className="space-y-1 border-t border-slate-100 p-3 text-sm dark:border-slate-800">
            <div className="flex justify-between text-slate-500"><span>MRP total</span><span>{money(totals.mrp, true)}</span></div>
            <div className="flex justify-between text-slate-500"><span>Discount</span><span>− {money(totals.disc, true)}</span></div>
            <div className="flex justify-between text-slate-500"><span>GST included</span><span>{money(totals.tax, true)}</span></div>
            {totals.round !== 0 && <div className="flex justify-between text-slate-500"><span>Round off</span><span>{totals.round > 0 ? "+" : "−"} {money(Math.abs(totals.round), true)}</span></div>}
            <div className="flex items-center justify-between border-t border-dashed pt-2 text-lg font-extrabold text-navy dark:text-white"><span>Grand total</span><span>{money(totals.rounded, true)}</span></div>
          </div>

          <div className="space-y-2 border-t border-slate-100 p-3 dark:border-slate-800">
            <div className="grid grid-cols-5 gap-1.5">
              {([["cash", "Cash", Banknote], ["upi", "UPI", QrCode], ["card", "Card", CreditCard], ["credit", "Credit", Wallet], ["split", "Split", Plus]] as const).map(([m, label, Icon]) => (
                <button key={m} onClick={() => setMode(m)} className={`flex flex-col items-center gap-0.5 rounded-lg border px-1 py-2 text-xs font-semibold transition ${mode === m ? "border-brand-600 bg-brand-50 text-brand-800" : "border-slate-200 text-slate-600 hover:border-brand-400"}`}><Icon className="h-4 w-4" />{label}</button>
              ))}
            </div>
            {mode === "split" && (
              <div className="grid grid-cols-3 gap-2">{(["cash", "upi", "card"] as const).map((m) => <div key={m}><label className="text-[11px] uppercase text-slate-500">{m}</label><input type="number" min={0} className="input !py-1.5" value={split[m]} onChange={(e) => setSplit((s) => ({ ...s, [m]: e.target.value }))} /></div>)}
                <div className="col-span-3 text-xs text-slate-500">Balance {money(Math.max(totals.rounded - splitPaid, 0), true)} {totals.rounded - splitPaid > 0 && (customer ? "goes on credit" : "— select a customer for credit")}</div></div>
            )}
            {mode === "credit" && <p className="text-xs text-slate-500">{customer ? `Full amount will be added to ${customer.name}'s due (credit limit applies).` : "Select a customer to bill on credit."}</p>}
            <Button size="lg" className="w-full" disabled={!canPay} loading={pay.isPending} onClick={() => pay.mutate()}>Charge {money(totals.rounded, true)}</Button>
          </div>
        </aside>
      </div>

      <Modal open={heldOpen} title="Held bills" onClose={() => setHeldOpen(false)}>
        {held.isLoading ? <Spinner /> : !held.data?.length ? <p className="py-8 text-center text-sm text-slate-500">No bills on hold.</p> : (
          <ul className="divide-y">{held.data.map((h) => <li key={h.id} className="flex items-center justify-between py-2.5 text-sm"><div><b>{String(h.label)}</b><div className="text-xs text-slate-500">{(h.payload as { cart: Line[] }).cart.length} items</div></div><Button size="sm" onClick={() => resume(h)}>Resume</Button></li>)}</ul>
        )}
      </Modal>
      <InvoiceModal inv={done} onClose={() => setDone(null)} />
    </div>
  );
}
