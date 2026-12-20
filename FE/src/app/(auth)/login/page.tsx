"use client";

import axios from "axios";
import { BarChart3, Eye, EyeOff, Lock, MonitorSmartphone, Package, Pill, ShieldCheck, Truck, User as UserIcon } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/common/ui";
import { HOME_ROUTE } from "@/config/navigation";
import { API_URL } from "@/lib/api";
import { errorMessage } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import type { User } from "@/types";

const DEMO = [
  { u: "owner", p: "Owner@123", label: "Owner", icon: BarChart3 },
  { u: "pharmacist", p: "Pharma@123", label: "Pharmacist", icon: Pill },
  { u: "cashier", p: "Cashier@123", label: "Cashier", icon: MonitorSmartphone },
  { u: "manager", p: "Manager@123", label: "Manager", icon: Package },
  { u: "superadmin", p: "Super@12345", label: "Super admin", icon: ShieldCheck },
  { u: "owner", p: "Owner@123", label: "Purchase", icon: Truck },
];

const FEATURES = ["Fast POS & GST billing", "Batch-wise stock · FEFO", "Expiry alerts & quarantine", "Schedule H / H1 / X control", "Purchase & supplier ledger", "Multi-branch reports"];
const home = (u: User) => (u.is_superuser && !u.business ? "/super-admin" : (HOME_ROUTE[u.home_page] ?? "/dashboard"));

export default function LoginPage() {
  const router = useRouter();
  const { access, hydrated, setSession, user } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (hydrated && access && user) router.replace(home(user));
  }, [hydrated, access, user, router]);

  async function login(u = username, p = password) {
    setError("");
    if (!u || !p) {
      setError("Enter username and password");
      return;
    }
    setLoading(true);
    try {
      const { data } = await axios.post<{ access: string; refresh: string; user: User }>(`${API_URL}/auth/login/`, { username: u, password: p });
      setSession({ access: data.access, refresh: data.refresh, user: data.user });
      toast.success(`Welcome, ${data.user.first_name || data.user.username}!`);
      router.replace(home(data.user));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      {/* brand panel */}
      <div className="relative hidden overflow-hidden bg-navy p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-600/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -left-20 h-[28rem] w-[28rem] rounded-full bg-sky-500/20 blur-3xl" />
        <div className="relative flex items-center gap-3">
          <Image src="/logo.svg" alt="" width={48} height={48} className="rounded-xl" priority />
          <div>
            <div className="font-display text-xl font-extrabold tracking-wide">
              NIRGHOS <span className="text-brand-400">MEDICAL</span>
            </div>
            <div className="text-sm text-slate-400">Medical Shop Management ERP</div>
          </div>
        </div>
        <div className="relative max-w-lg">
          <h1 className="font-display text-4xl font-extrabold leading-tight">
            Smart Pharmacy.
            <br />
            <span className="text-brand-400">Simple Management.</span>
          </h1>
          <p className="mt-4 text-slate-300">Billing, batch-wise stock, expiry control, purchase, prescriptions and compliance registers in one place — for one medical shop or a whole pharmacy chain.</p>
          <div className="mt-8 grid grid-cols-2 gap-3">
            {FEATURES.map((f) => (
              <div key={f} className="flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2.5 text-sm ring-1 ring-white/10">
                <span className="h-1.5 w-1.5 rounded-full bg-brand-400" /> {f}
              </div>
            ))}
          </div>
        </div>
        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} Nirghos · Made in India 🇮🇳</p>
      </div>

      {/* form */}
      <div className="flex items-center justify-center bg-cream p-6 dark:bg-[#0b1624]">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Image src="/logo.svg" alt="" width={44} height={44} className="rounded-xl" priority />
            <div className="font-display text-lg font-extrabold text-navy dark:text-white">
              NIRGHOS <span className="text-brand-600">MEDICAL</span>
            </div>
          </div>
          <h2 className="font-display text-2xl font-bold text-navy dark:text-white">Welcome back 👋</h2>
          <p className="mt-1 text-sm text-slate-500">Sign in to manage your pharmacy.</p>

          <form
            className="mt-7 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              login();
            }}
          >
            <div>
              <label htmlFor="username" className="label">
                Username, email or mobile
              </label>
              <div className="relative">
                <UserIcon className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input id="username" autoFocus autoComplete="username" className="input !py-2.5 pl-9" value={username} onChange={(e) => setUsername(e.target.value)} />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input id="password" type={show ? "text" : "password"} autoComplete="current-password" className="input !py-2.5 pl-9 pr-10" value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" aria-label={show ? "Hide password" : "Show password"} className="absolute right-2 top-2 rounded p-1 text-slate-400 hover:text-slate-700" onClick={() => setShow((s) => !s)}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{error}</p>}
            <Button type="submit" size="lg" className="w-full" loading={loading}>
              Sign in
            </Button>
          </form>

          <div className="mt-8">
            <div className="mb-3 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-slate-400">
              <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" /> Try a demo role <span className="h-px flex-1 bg-slate-200 dark:bg-slate-700" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              {DEMO.map((d) => (
                <button
                  key={d.label}
                  disabled={loading}
                  onClick={() => {
                    setUsername(d.u);
                    setPassword(d.p);
                    login(d.u, d.p);
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-xl border border-[#e3eaf3] bg-white px-2 py-3 text-xs font-semibold text-slate-700 transition hover:-translate-y-0.5 hover:border-brand-400 hover:text-brand-700 hover:shadow-md disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <d.icon className="h-5 w-5 text-brand-600" />
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
