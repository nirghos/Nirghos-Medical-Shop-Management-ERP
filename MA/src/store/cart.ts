import { create } from "zustand";

export interface PBatch { id: string; batch_no: string; expiry_date: string; qty: number; mrp: number; rate: number; near_expiry: boolean }
export interface PMed { id: string; name: string; generic_name: string; schedule: string; restricted: boolean; gst_rate: number; mrp: number; available: number; batches: PBatch[] }
export interface Line { med: PMed; qty: number; batch: string }

export const lineRate = (l: Line) => Number((l.batch ? l.med.batches.find((b) => b.id === l.batch)?.rate : l.med.batches[0]?.rate) ?? l.med.mrp);

interface Cart {
  lines: Line[];
  customer: { id: string; name: string } | null;
  prescription: string;
  add: (m: PMed) => boolean;
  setQty: (id: string, qty: number) => void;
  remove: (id: string) => void;
  setCustomer: (c: { id: string; name: string } | null) => void;
  setPrescription: (id: string) => void;
  clear: () => void;
  total: () => number;
}
export const useCart = create<Cart>((set, get) => ({
  lines: [], customer: null, prescription: "",
  add: (m) => {
    if (m.available <= 0) return false;
    set((s) => {
      const ex = s.lines.find((l) => l.med.id === m.id);
      if (ex) return { lines: s.lines.map((l) => (l === ex ? { ...l, qty: Math.min(l.qty + 1, m.available) } : l)) };
      return { lines: [...s.lines, { med: m, qty: 1, batch: "" }] };
    });
    return true;
  },
  setQty: (id, qty) => set((s) => ({ lines: s.lines.map((l) => (l.med.id === id ? { ...l, qty: Math.max(1, Math.min(qty, l.med.available)) } : l)) })),
  remove: (id) => set((s) => ({ lines: s.lines.filter((l) => l.med.id !== id) })),
  setCustomer: (customer) => set({ customer }),
  setPrescription: (prescription) => set({ prescription }),
  clear: () => set({ lines: [], customer: null, prescription: "" }),
  total: () => Math.round(get().lines.reduce((s, l) => s + l.qty * lineRate(l), 0)),
}));
