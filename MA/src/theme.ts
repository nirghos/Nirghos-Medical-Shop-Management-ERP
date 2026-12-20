export const C = {
  navy: "#142B4A", navy2: "#1D3A63", emerald: "#0D9668", emeraldSoft: "#E6F6F0", bg: "#F5F8FC", card: "#FFFFFF", border: "#E3EAF3", text: "#0F1F36", muted: "#64748B",
  amber: "#F59E0B", amberSoft: "#FEF3C7", red: "#DC5252", redSoft: "#FDECEC", blueSoft: "#E0F2FE",
};
export const R = { card: 16, input: 12, btn: 12 };
export const money = (v: unknown, d = false) => {
  const n = Number(v ?? 0);
  return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2, minimumFractionDigits: d || !Number.isInteger(n) ? 2 : 0 });
};
export const compact = (v: unknown) => {
  const n = Number(v ?? 0);
  if (Math.abs(n) >= 10000000) return `₹${(n / 10000000).toFixed(2)}Cr`;
  if (Math.abs(n) >= 100000) return `₹${(n / 100000).toFixed(2)}L`;
  if (Math.abs(n) >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return money(n);
};
export const fmtDate = (v?: string | null) => {
  if (!v) return "—";
  const d = new Date(v.length <= 10 ? `${v}T00:00:00` : v);
  return isNaN(d.getTime()) ? v : d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
};
export const daysLeft = (v: string) => Math.ceil((new Date(`${v}T00:00:00`).getTime() - Date.now()) / 86400000);
