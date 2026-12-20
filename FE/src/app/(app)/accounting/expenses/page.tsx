"use client";
import { CrudPage } from "@/components/tables/CrudPage";
import { money, todayISO } from "@/lib/utils";

export default function Page() {
  return <CrudPage title="Expenses" subtitle="Rent, salaries, utilities and other running costs" endpoint="expenses" module="accounting" dateFilter={{ name: "date", label: "Date" }}
    columns={[{ key: "date", label: "Date", kind: "date" }, { key: "category", label: "Head" }, { key: "payee", label: "Payee" }, { key: "mode", label: "Mode", kind: "badge" }, { key: "amount", label: "Amount", render: (r) => <b>{money(r.amount)}</b> }, { key: "note", label: "Note" }]}
    filters={[{ name: "category", label: "Head", optionsFrom: { endpoint: "expense-categories" } }]}
    fields={[{ name: "date", label: "Date", type: "date", required: true, default: todayISO() }, { name: "category", label: "Expense head", type: "select", required: true, optionsFrom: { endpoint: "expense-categories" } },
      { name: "amount", label: "Amount (₹)", type: "number", required: true, min: 0 }, { name: "mode", label: "Paid by", type: "select", default: "cash", options: ["cash", "upi", "card", "bank"].map((v) => ({ value: v, label: v.toUpperCase() })) },
      { name: "payee", label: "Payee" }, { name: "reference", label: "Reference" }, { name: "note", label: "Note", full: true }]} />;
}
