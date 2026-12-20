"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Building2, ChevronRight, LogOut, Menu, Moon, Search, ShoppingCart, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { initials, useNav } from "@/components/layout/Sidebar";
import { api } from "@/lib/api";
import { ago, cn } from "@/lib/utils";
import { isLocked, useAuth } from "@/store/auth";
import { useTheme } from "@/store/theme";

interface Notif {
  id: string;
  kind: string;
  module: string;
  title: string;
  message: string;
  link: string;
  read: boolean;
  created_at: string;
}

function BranchSwitcher() {
  const { user, branchId, setBranch } = useAuth();
  const qc = useQueryClient();
  if (!user) return null;
  const locked = isLocked(user);
  if (locked || user.branches.length <= 1)
    return user.branch_name || user.branches[0] ? (
      <span className="hidden items-center gap-1.5 rounded-lg bg-brand-50 px-2.5 py-1.5 text-xs font-semibold text-brand-800 md:inline-flex dark:bg-brand-900/30 dark:text-brand-300">
        <Building2 className="h-3.5 w-3.5" /> {user.branch_name ?? user.branches[0]?.name}
      </span>
    ) : null;
  return (
    <label className="relative hidden items-center md:flex">
      <Building2 className="pointer-events-none absolute left-2.5 h-4 w-4 text-brand-700" />
      <select
        aria-label="Branch"
        className="input !w-auto !py-1.5 pl-8 font-medium"
        value={branchId}
        onChange={(e) => {
          setBranch(e.target.value);
          qc.invalidateQueries();
        }}
      >
        {user.is_admin && <option value="all">All branches</option>}
        {user.branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </label>
  );
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["my-notifications"],
    refetchInterval: 45_000,
    queryFn: async () => (await api.get<{ results: Notif[]; unread: number }>("/notifications/")).data,
  });
  const mark = useMutation({
    mutationFn: async (ids?: string[]) => api.post("/notifications/mark-read/", ids ? { ids } : {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-notifications"] }),
  });
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);
  const unread = q.data?.unread ?? 0;
  return (
    <div className="relative" ref={ref}>
      <button aria-label="Notifications" className="relative rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => setOpen((o) => !o)}>
        <Bell className="h-5 w-5" />
        {unread > 0 && <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-[360px] max-w-[90vw] animate-pop overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
            <span className="font-semibold text-navy dark:text-white">Notifications</span>
            {unread > 0 && (
              <button className="text-xs font-medium text-brand-700 hover:underline" onClick={() => mark.mutate(undefined)}>
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-[420px] overflow-y-auto">
            {(q.data?.results ?? []).length === 0 && <p className="py-10 text-center text-sm text-slate-500">You are all caught up 🎉</p>}
            {(q.data?.results ?? []).slice(0, 30).map((n) => (
              <button
                key={n.id}
                className={cn("flex w-full gap-3 border-b border-slate-50 px-4 py-3 text-left transition hover:bg-cream dark:border-slate-800 dark:hover:bg-slate-800", !n.read && "bg-brand-50/50 dark:bg-brand-900/10")}
                onClick={() => {
                  if (!n.read) mark.mutate([n.id]);
                  if (n.link) {
                    router.push(n.link);
                    setOpen(false);
                  }
                }}
              >
                <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read ? "bg-slate-300" : n.kind === "alert" || n.kind === "warning" ? "bg-amber-500" : "bg-brand-600")} />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium text-slate-800 dark:text-slate-100">{n.title}</span>
                  {n.message && <span className="block truncate text-xs text-slate-500">{n.message}</span>}
                  <span className="mt-0.5 block text-[11px] text-slate-400">{ago(n.created_at)}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function Header({ onMenu }: { onMenu: () => void }) {
  const router = useRouter();
  const { user, refresh, logout, can } = useAuth();
  const { dark, toggle } = useTheme();
  const pathname = usePathname();
  const [palette, setPalette] = useState(false);
  const nav = useNav();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPalette((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  let crumb: { group: string; page: string } | null = null;
  let best = 0;
  for (const g of nav) {
    for (const i of g.items ?? [{ label: g.label, href: g.href! }]) {
      if ((pathname === i.href || pathname.startsWith(i.href + "/")) && i.href.length > best) {
        best = i.href.length;
        crumb = { group: g.label, page: i.label };
      }
    }
  }

  async function doLogout() {
    try {
      await api.post("/auth/logout/", { refresh });
    } catch {
      /* ignore */
    }
    logout();
    router.replace("/login");
  }

  return (
    <>
      <header className="no-print sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#e3eaf3] bg-cream/85 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-[#0b1624]/85">
        <div className="flex min-w-0 items-center gap-2">
          <button className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" onClick={onMenu} aria-label="Menu">
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 text-sm leading-tight">
            <div className="truncate font-semibold text-navy dark:text-white">{crumb ? crumb.page : (user?.business_name ?? "Nirghos Medical")}</div>
            <div className="mt-0.5 hidden items-center gap-1 truncate text-xs text-slate-500 sm:flex">
              <span>{user?.business_name ?? "Nirghos Medical"}</span>
              {crumb && crumb.page !== crumb.group && (
                <>
                  <ChevronRight className="h-3 w-3" />
                  <span>{crumb.group}</span>
                </>
              )}
            </div>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            onClick={() => setPalette(true)}
            aria-label="Quick jump to a page"
            className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-500 transition hover:border-brand-500 sm:flex dark:border-slate-700 dark:bg-slate-800/60"
          >
            <Search className="h-4 w-4" />
            <span className="hidden lg:inline">Search pages…</span>
            <kbd className="hidden rounded border border-slate-200 bg-slate-50 px-1.5 text-[10px] font-semibold text-slate-500 lg:inline dark:border-slate-600 dark:bg-slate-900">Ctrl K</kbd>
          </button>
          <BranchSwitcher />
          {can("pos", "create") && !pathname.startsWith("/pos") && (
            <Link href="/pos" className="hidden items-center gap-1.5 rounded-[10px] bg-brand-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-brand-700 sm:inline-flex">
              <ShoppingCart className="h-4 w-4" /> New bill
            </Link>
          )}
          <Notifications />
          <button className="rounded-lg p-2 hover:bg-slate-100 dark:hover:bg-slate-800" onClick={toggle} aria-label="Toggle theme">
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <Link href="/profile" aria-label="My profile" className="flex items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-navy text-sm font-semibold text-white ring-2 ring-white dark:ring-slate-900">{initials(user?.first_name, user?.last_name, user?.username)}</span>
          </Link>
          <button className="rounded-lg p-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20" onClick={doLogout} title="Logout" aria-label="Logout">
            <LogOut className="h-5 w-5" />
          </button>
        </div>
      </header>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
    </>
  );
}
