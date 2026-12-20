"use client";

import { ChevronDown, Search, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { NAV, SUPER_NAV, type NavGroup } from "@/config/navigation";
import { cn } from "@/lib/utils";
import { useAuth } from "@/store/auth";

export function initials(first?: string, last?: string, username?: string) {
  return ((first?.[0] ?? username?.[0] ?? "") + (last?.[0] ?? "")).toUpperCase();
}

export function useNav(): NavGroup[] {
  const can = useAuth((s) => s.can);
  const user = useAuth((s) => s.user); // re-render on permission change
  if (user?.is_superuser && !user.business) return SUPER_NAV;
  return NAV.map((g) => ({ ...g, items: g.items?.filter((i) => !i.module || can(i.module, i.action ?? "view")) }))
    .filter((g) => (g.items ? g.items.length > 0 : !g.module || can(g.module, "view")));
}

function isActive(pathname: string, href: string) {
  return pathname === href || (href.length > 1 && pathname.startsWith(href + "/") && !["/inventory", "/purchases", "/sales", "/settings", "/accounting", "/gst", "/prescriptions", "/reports"].includes(href));
}

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const pathname = usePathname();
  const user = useAuth((s) => s.user);
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState("");
  const f = filter.trim().toLowerCase();
  const nav = useNav()
    .map((g) => (f && g.items && !g.label.toLowerCase().includes(f) ? { ...g, items: g.items.filter((i) => i.label.toLowerCase().includes(f)) } : g))
    .filter((g) => (g.items ? g.items.length > 0 : !f || g.label.toLowerCase().includes(f)));

  return (
    <aside
      className={cn(
        "sidebar-scroll no-print fixed inset-y-0 left-0 z-40 flex w-64 flex-col overflow-y-auto bg-navy text-slate-300 shadow-2xl transition-transform lg:translate-x-0 lg:shadow-none",
        open ? "translate-x-0" : "-translate-x-full",
      )}
    >
      <div className="sticky top-0 z-10 bg-navy/95 backdrop-blur">
        <div className="flex h-16 items-center gap-3 border-b border-white/10 px-5">
          <Image src="/logo.svg" alt="" width={36} height={36} className="rounded-[10px]" />
          <div className="leading-tight">
            <div className="font-display text-[15px] font-extrabold tracking-wide text-white">NIRGHOS <span className="text-brand-400">MEDICAL ERP</span></div>
            <div className="text-[11px] text-slate-400">Smart Pharmacy Management</div>
          </div>
        </div>
        <div className="px-3 pt-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Find a page…"
              aria-label="Filter menu"
              className="w-full rounded-lg border border-white/10 bg-white/5 py-2 pl-8 pr-8 text-sm text-white outline-none placeholder:text-slate-500 focus:border-brand-400/60 focus:bg-white/10"
            />
            {filter && (
              <button aria-label="Clear menu filter" onClick={() => setFilter("")} className="absolute right-2 top-2 rounded p-0.5 text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 p-3">
        {nav.map((g) => {
          const Icon = g.icon;
          if (!g.items) {
            const on = isActive(pathname, g.href!) || pathname.startsWith(g.href! + "/");
            return (
              <Link
                key={g.label}
                href={g.href!}
                onClick={onNavigate}
                className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-white/10 hover:text-white", on && "bg-brand-600 text-white shadow-md shadow-black/20")}
              >
                <Icon className="h-[18px] w-[18px]" />
                {g.label}
              </Link>
            );
          }
          const active = g.items.some((i) => isActive(pathname, i.href));
          const isOpen = f ? true : (toggled[g.label] ?? active);
          return (
            <div key={g.label}>
              <button
                onClick={() => setToggled((p) => ({ ...p, [g.label]: !isOpen }))}
                className={cn("flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition hover:bg-white/10", active ? "text-white" : "text-slate-300")}
              >
                <Icon className={cn("h-[18px] w-[18px]", active && "text-brand-400")} />
                <span className="flex-1 text-left">{g.label}</span>
                <ChevronDown className={cn("h-4 w-4 opacity-50 transition", isOpen && "rotate-180")} />
              </button>
              {isOpen && (
                <div className="ml-[21px] mt-0.5 space-y-0.5 border-l border-white/10 py-0.5 pl-3">
                  {g.items.map((i) => {
                    const on = isActive(pathname, i.href);
                    return (
                      <Link
                        key={i.href}
                        href={i.href}
                        onClick={onNavigate}
                        className={cn(
                          "relative block rounded-md px-3 py-1.5 text-[13px] text-slate-400 transition hover:bg-white/10 hover:text-white",
                          on && "bg-white/10 font-medium text-white before:absolute before:-left-[13px] before:top-1.5 before:h-5 before:w-[3px] before:rounded-full before:bg-brand-400",
                        )}
                      >
                        {i.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        {nav.length === 0 && <p className="px-3 py-6 text-center text-sm text-slate-500">Nothing matches “{filter}”</p>}
      </nav>
      <Link href="/profile" onClick={onNavigate} className="m-3 mt-4 flex items-center gap-3 rounded-xl bg-white/5 p-3 text-xs text-slate-400 ring-1 ring-white/10 transition hover:bg-white/10">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-600 text-sm font-semibold text-white">{initials(user?.first_name, user?.last_name, user?.username)}</span>
        <div className="min-w-0">
          <div className="truncate font-semibold text-white">{user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}</div>
          <div className="truncate">{user?.role_name ?? (user?.is_superuser ? "Super admin" : "")}{user?.branch_name ? ` · ${user.branch_name}` : ""}</div>
        </div>
      </Link>
    </aside>
  );
}
