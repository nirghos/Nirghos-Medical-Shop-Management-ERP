"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Spinner } from "@/components/common/ui";
import { Header } from "@/components/layout/Header";
import { Sidebar } from "@/components/layout/Sidebar";
import { api } from "@/lib/api";
import { useAuth } from "@/store/auth";
import type { User } from "@/types";

/** Full-screen work surfaces (POS billing) hide the sidebar. */
const FULLSCREEN = ["/pos"];

export default function AppLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { access, hydrated, setUser } = useAuth();
  const [open, setOpen] = useState(false);
  const full = FULLSCREEN.includes(pathname);

  useEffect(() => {
    if (hydrated && !access) router.replace("/login");
  }, [hydrated, access, router]);

  useEffect(() => {
    if (hydrated && access) api.get<User>("/auth/me/").then((r) => setUser(r.data)).catch(() => {});
  }, [hydrated, access, setUser]);

  if (!hydrated || !access) return <Spinner className="py-40" />;

  if (full) return <div className="min-h-screen">{children}</div>;

  return (
    <div className="min-h-screen">
      <Sidebar open={open} onNavigate={() => setOpen(false)} />
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={() => setOpen(false)} />}
      <div className="lg:pl-64">
        <Header onMenu={() => setOpen(true)} />
        <main className="mx-auto max-w-[1600px] animate-rise p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
