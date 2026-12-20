"use client";

import { CornerDownLeft, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useNav } from "@/components/layout/Sidebar";
import { cn } from "@/lib/utils";

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const nav = useNav();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const all = useMemo(() => nav.flatMap((g) => (g.items ?? [{ label: g.label, href: g.href! }]).map((i) => ({ group: g.label, label: i.label, href: i.href }))), [nav]);
  const list = all.filter((i) => `${i.group} ${i.label}`.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 12);

  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setQ("");
      setIdx(0);
    }
  }

  if (!open) return null;
  const go = (href: string) => {
    router.push(href);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-[#0d1d30]/50 p-4 pt-[12vh] backdrop-blur-[2px]" onMouseDown={onClose}>
      <div className="w-full max-w-lg animate-pop overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-900" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 dark:border-slate-800">
          <Search className="h-5 w-5 text-slate-400" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") setIdx((i) => Math.min(i + 1, list.length - 1));
              else if (e.key === "ArrowUp") setIdx((i) => Math.max(i - 1, 0));
              else if (e.key === "Enter" && list[idx]) go(list[idx].href);
              else if (e.key === "Escape") onClose();
            }}
            placeholder="Go to page… (POS, medicines, expiry, GST)"
            className="h-14 w-full bg-transparent text-sm outline-none"
          />
        </div>
        <div className="max-h-[50vh] overflow-y-auto p-2">
          {list.length === 0 && <p className="py-8 text-center text-sm text-slate-500">No page found</p>}
          {list.map((i, n) => (
            <button
              key={i.href}
              onMouseEnter={() => setIdx(n)}
              onClick={() => go(i.href)}
              className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm", n === idx ? "bg-brand-50 text-brand-800 dark:bg-brand-900/30 dark:text-brand-200" : "")}
            >
              <span>
                <span className="font-medium">{i.label}</span> <span className="text-xs text-slate-500">· {i.group}</span>
              </span>
              {n === idx && <CornerDownLeft className="h-4 w-4 opacity-60" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
