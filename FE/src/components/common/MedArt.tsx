"use client";
/** Flat product illustrations per dosage form - used as the medicine thumbnail in POS, lists and alerts. */
type Kind = "tablet" | "capsule" | "syrup" | "injection" | "tube" | "powder" | "drops" | "inhaler" | "device" | "mask";

const TINTS: Record<Kind, [string, string]> = {
  tablet: ["#E6F6EF", "#0D9668"], capsule: ["#FFF1E3", "#F08A24"], syrup: ["#FDEBEC", "#E5484D"], injection: ["#E8F1FD", "#2F7DE1"],
  tube: ["#EEF0FB", "#5B5BD6"], powder: ["#E6F7F8", "#0E9AA7"], drops: ["#F3EAFB", "#8E4EC6"], inhaler: ["#E8F1FD", "#2F7DE1"], device: ["#EDF1F6", "#142B4A"], mask: ["#E6F6EF", "#0D9668"],
};

export function kindOf(form?: string, name?: string): Kind {
  const f = (form || "").toLowerCase(); const n = (name || "").toLowerCase();
  if (/mask/.test(n)) return "mask";
  if (f === "tablet") return "tablet";
  if (f === "capsule") return "capsule";
  if (f === "syrup" || f === "suspension" || f === "lotion") return "syrup";
  if (f === "injection") return "injection";
  if (f === "ointment" || f === "cream" || f === "gel") return "tube";
  if (f === "powder" || f === "sachet") return "powder";
  if (f === "drops" || f === "spray") return "drops";
  if (f === "inhaler") return "inhaler";
  return "device";
}

function Art({ k, c }: { k: Kind; c: string }) {
  switch (k) {
    case "tablet":
      return (<g><rect x="14" y="27" width="44" height="26" rx="13" transform="rotate(-28 36 40)" fill="#fff" stroke={c} strokeWidth="3" /><path d="M36 22 L36 58" transform="rotate(-28 36 40)" stroke={c} strokeWidth="3" /><circle cx="52" cy="50" r="9" fill={c} opacity=".9" /><path d="M48 50h8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" /></g>);
    case "capsule":
      return (<g transform="rotate(-35 40 40)"><rect x="12" y="28" width="56" height="24" rx="12" fill="#fff" stroke={c} strokeWidth="3" /><path d="M40 28h16a12 12 0 0 1 0 24H40z" fill={c} /><path d="M20 35h12" stroke={c} strokeWidth="3" strokeLinecap="round" opacity=".5" /></g>);
    case "syrup":
      return (<g><rect x="31" y="12" width="18" height="10" rx="3" fill={c} /><path d="M33 22h14v6c8 3 12 8 12 16v18a6 6 0 0 1-6 6H27a6 6 0 0 1-6-6V44c0-8 4-13 12-16z" fill="#fff" stroke={c} strokeWidth="3" /><rect x="25" y="44" width="30" height="18" rx="3" fill={c} opacity=".18" /><path d="M40 48v10M35 53h10" stroke={c} strokeWidth="3.4" strokeLinecap="round" /></g>);
    case "injection":
      return (<g transform="rotate(-40 40 40)"><rect x="20" y="33" width="34" height="14" rx="3" fill="#fff" stroke={c} strokeWidth="3" /><rect x="24" y="36" width="14" height="8" rx="1.5" fill={c} opacity=".35" /><path d="M54 40h10" stroke={c} strokeWidth="3" strokeLinecap="round" /><path d="M14 40H20M10 33v14" stroke={c} strokeWidth="3" strokeLinecap="round" /><path d="M64 40h10" stroke={c} strokeWidth="2" strokeLinecap="round" /></g>);
    case "tube":
      return (<g transform="rotate(-18 40 40)"><path d="M18 26h40l-4 36H22z" fill="#fff" stroke={c} strokeWidth="3" strokeLinejoin="round" /><path d="M16 26h44" stroke={c} strokeWidth="3.5" strokeLinecap="round" /><path d="M32 62v6h12v-6" fill={c} stroke={c} strokeWidth="2.5" strokeLinejoin="round" /><rect x="26" y="36" width="24" height="14" rx="3" fill={c} opacity=".2" /><path d="M38 38v10M33 43h10" stroke={c} strokeWidth="3" strokeLinecap="round" /></g>);
    case "powder":
      return (<g><rect x="22" y="24" width="36" height="42" rx="4" fill="#fff" stroke={c} strokeWidth="3" /><path d="M22 34h36" stroke={c} strokeWidth="3" /><path d="M22 24l3-6h30l3 6" fill={c} opacity=".25" stroke={c} strokeWidth="2.5" strokeLinejoin="round" /><circle cx="40" cy="50" r="7" fill={c} opacity=".9" /><path d="M36.5 50h7M40 46.5v7" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /></g>);
    case "drops":
      return (<g><rect x="33" y="10" width="14" height="14" rx="3" fill={c} /><path d="M35 24h10l1 6c6 3 9 8 9 15v15a5 5 0 0 1-5 5H30a5 5 0 0 1-5-5V45c0-7 3-12 9-15z" fill="#fff" stroke={c} strokeWidth="3" /><path d="M40 40c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill={c} opacity=".85" /></g>);
    case "inhaler":
      return (<g><path d="M26 18h22v28a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z" fill="#fff" stroke={c} strokeWidth="3" /><path d="M48 52h12a6 6 0 0 1 6 6v0a6 6 0 0 1-6 6H34V52" fill={c} /><rect x="30" y="24" width="14" height="14" rx="3" fill={c} opacity=".22" /><path d="M54 24l8-6M56 32l10-2M54 40l8 4" stroke={c} strokeWidth="2.5" strokeLinecap="round" opacity=".6" /></g>);
    case "mask":
      return (<g><path d="M14 30c10-6 42-6 52 0v16c0 10-10 18-26 18S14 56 14 46z" fill="#fff" stroke={c} strokeWidth="3" strokeLinejoin="round" /><path d="M24 38h32M24 46h32M24 54h32" stroke={c} strokeWidth="2.4" strokeLinecap="round" opacity=".5" /><path d="M14 36h-6M66 36h6M14 44h-6M66 44h6" stroke={c} strokeWidth="2.4" strokeLinecap="round" /></g>);
    default:
      return (<g><rect x="18" y="20" width="44" height="42" rx="8" fill="#fff" stroke={c} strokeWidth="3" /><rect x="25" y="27" width="30" height="14" rx="3" fill={c} opacity=".2" /><path d="M40 28v12M34 34h12" stroke={c} strokeWidth="3.2" strokeLinecap="round" /><circle cx="30" cy="52" r="3.2" fill={c} /><circle cx="40" cy="52" r="3.2" fill={c} opacity=".6" /><circle cx="50" cy="52" r="3.2" fill={c} opacity=".3" /></g>);
  }
}

export default function MedArt({ form, name, size = 44, rounded = "rounded-xl" }: { form?: string; name?: string; size?: number; rounded?: string }) {
  const k = kindOf(form, name); const [bg, c] = TINTS[k];
  return (
    <span className={`inline-flex shrink-0 items-center justify-center ${rounded}`} style={{ width: size, height: size, background: bg }} aria-hidden>
      <svg viewBox="0 0 80 80" width={size * 1.0} height={size * 1.0}><Art k={k} c={c} /></svg>
    </span>
  );
}
