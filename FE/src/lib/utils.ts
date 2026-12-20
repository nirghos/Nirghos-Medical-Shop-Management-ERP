import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Flatten DRF error payload into a readable message. */
export function errorMessage(err: unknown): string {
  const e = err as { response?: { data?: { message?: string; detail?: string; errors?: unknown } }; message?: string };
  const d = e?.response?.data;
  if (d?.message && d.message !== "Validation failed" && d.message !== "Request failed") return d.message;
  if (d?.errors && typeof d.errors === "object") {
    const errs = d.errors as Record<string, unknown>;
    if (Array.isArray(errs)) return String(errs[0]);
    const first = Object.entries(errs)[0];
    if (first) {
      const v = Array.isArray(first[1]) ? first[1][0] : typeof first[1] === "object" && first[1] ? Object.values(first[1] as object)[0] : first[1];
      return first[0] === "non_field_errors" || first[0] === "detail" ? String(v) : `${pretty(first[0])}: ${Array.isArray(v) ? v[0] : String(v)}`;
    }
  }
  return d?.detail || d?.message || e?.message || "Something went wrong";
}

export function money(v: unknown, decimals?: boolean): string {
  const n = Number(v ?? 0);
  return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: decimals || !Number.isInteger(n) ? 2 : 0 });
}

export function compact(v: unknown): string {
  const n = Number(v ?? 0);
  if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`;
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  if (Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return money(n);
}

export function num(v: unknown, digits = 2): string {
  const n = Number(v ?? 0);
  return n.toLocaleString("en-IN", { maximumFractionDigits: digits });
}

export function fmtDate(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v).length <= 10 ? `${v}T00:00:00` : String(v));
  return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function fmtDateTime(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? String(v) : d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function fmtTime(v: unknown): string {
  if (!v) return "—";
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? String(v) : d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export function ago(v: unknown): string {
  if (!v) return "";
  const mins = Math.floor((Date.now() - new Date(String(v)).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h ${mins % 60}m ago`;
  return fmtDate(v);
}

export function pretty(v: unknown): string {
  const s = String(v ?? "").replace(/_/g, " ");
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : "—";
}

export function todayISO(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function monthStartISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

export function uid(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export type Tone = "green" | "red" | "slate" | "amber" | "blue" | "violet";
const TONES: Record<string, Tone> = {
  H: "amber", H1: "red", X: "red", none: "slate", final: "green", quarantine: "amber", recalled: "red", verified: "green", trial: "blue", grace: "amber", out: "red",
  fulfilled: "green", in: "green", pos: "slate", split: "violet", bank: "blue", cheque: "slate", sale_return: "amber", purchase_return: "amber", cancel: "red", release: "green",
  active: "green", paid: "green", approved: "green", completed: "green", resolved: "green", closed: "slate", present: "green", available: "green", done: "green",
  received: "blue", preparing: "amber", ready: "green", served: "violet", delivered: "green", posted: "green", sent: "blue", in_transit: "blue", ok: "green",
  pending: "amber", unpaid: "red", partial: "amber", part_refunded: "amber", open: "blue", held: "slate", draft: "slate", submitted: "blue", booked: "blue", confirmed: "green",
  seated: "violet", waiting: "amber", notified: "blue", left: "slate", assigned: "blue", picked_up: "violet", scheduled: "blue", in_store: "slate", responded: "green",
  rejected: "red", cancelled: "red", refunded: "red", absent: "red", expired: "red", failed: "red", inactive: "slate", no_show: "red", out_of_stock: "red", low: "amber",
  occupied: "red", reserved: "amber", cleaning: "blue", out_of_service: "slate", late: "amber", half_day: "amber", leave: "blue", week_off: "slate", on_leave: "blue",
  resigned: "slate", terminated: "red", busy: "amber", off: "slate", vip: "violet", regular: "green", new: "blue", rush: "red", high: "amber", normal: "slate", medium: "amber",
  ordered: "violet", earn: "green", redeem: "amber", bonus: "violet", adjust: "slate", expire: "red", reverse: "red", credit: "green", debit: "red",
  dine_in: "blue", takeaway: "amber", delivery: "violet", online: "green", qr: "green", kiosk: "slate", cash: "green", upi: "violet", card: "blue", wallet: "amber",
  veg: "green", non_veg: "red", egg: "amber", vegan: "green", jain: "green", B2B: "violet", B2C: "slate", Refund: "red", Cancelled: "amber",
  purchase: "green", sale: "blue", wastage: "red", opening: "slate", stock_in: "green", stock_out: "amber", adjustment: "violet", transfer_in: "blue", transfer_out: "amber", return: "green",
};
export const toneOf = (v: unknown): Tone => TONES[String(v)] ?? "slate";

export const daysTone = (d: number): Tone => (d < 0 ? "red" : d <= 30 ? "red" : d <= 90 ? "amber" : "green");
export const expiryLabel = (d: number) => (d < 0 ? `Expired ${Math.abs(d)}d ago` : d === 0 ? "Expires today" : `${d} days left`);
