"use client";

import { Loader2, X, Inbox, AlertTriangle } from "lucide-react";
import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn, type Tone } from "@/lib/utils";

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" | "ghost" | "navy" | "soft"; size?: "sm" | "md" | "lg"; loading?: boolean }) {
  const styles = {
    primary: "bg-brand-600 text-white shadow-sm shadow-brand-700/25 hover:bg-brand-700",
    navy: "bg-navy text-white shadow-sm shadow-navy/30 hover:bg-navy-700 dark:bg-slate-700 dark:hover:bg-slate-600",
    secondary: "border border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800",
    soft: "bg-brand-50 text-brand-800 hover:bg-brand-100 dark:bg-brand-900/30 dark:text-brand-300",
    danger: "bg-red-600 text-white hover:bg-red-700",
    ghost: "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
  }[variant];
  const sizes = { sm: "px-2.5 py-1.5 text-xs", md: "px-4 py-2 text-sm", lg: "px-5 py-3 text-base" }[size];
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-[10px] font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55",
        styles,
        sizes,
        className,
      )}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Card({ className, children, onClick }: { className?: string; children: ReactNode; onClick?: () => void }) {
  return (
    <div
      onClick={onClick}
      className={cn("rounded-2xl border border-[#e3eaf3] bg-white shadow-[0_1px_2px_rgba(20,43,69,0.04),0_6px_16px_-10px_rgba(20,43,69,0.12)] dark:border-slate-800 dark:bg-slate-900", className)}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, actions, icon }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5 dark:border-slate-800">
      <div className="flex min-w-0 items-center gap-2.5">
        {icon && <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300 [&_svg]:h-4 [&_svg]:w-4">{icon}</span>}
        <div className="min-w-0">
          <h3 className="truncate font-semibold text-navy dark:text-white">{title}</h3>
          {subtitle && <p className="truncate text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

const BADGE: Record<Tone, string> = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-900/30 dark:text-emerald-300",
  red: "bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-900/30 dark:text-red-300",
  amber: "bg-amber-50 text-amber-800 ring-amber-600/25 dark:bg-amber-900/30 dark:text-amber-300",
  slate: "bg-slate-100 text-slate-700 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300",
  blue: "bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-900/30 dark:text-sky-300",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/20 dark:bg-violet-900/30 dark:text-violet-300",
};
const DOT: Record<Tone, string> = { green: "bg-emerald-500", red: "bg-red-500", amber: "bg-amber-500", slate: "bg-slate-400", blue: "bg-sky-500", violet: "bg-violet-500" };

export function Badge({ children, tone = "slate", dot = true, className }: { children: ReactNode; tone?: Tone; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset", BADGE[tone], className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", DOT[tone])} />}
      {children}
    </span>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
  wide,
  size,
}: {
  open: boolean;
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  size?: "sm" | "md" | "lg" | "xl";
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  const w = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" }[size ?? (wide ? "lg" : "md")];
  return (
    <div className="fixed inset-0 z-50 flex animate-fade items-start justify-center overflow-y-auto bg-[#0d1d30]/55 p-4 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={cn("my-8 w-full animate-pop overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-slate-900/5 dark:bg-slate-900 dark:ring-white/10", w)}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-cream/70 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-800/40">
          <h3 className="font-semibold text-navy dark:text-white">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1 text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:hover:bg-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  message,
  onConfirm,
  onCancel,
  loading,
  confirmLabel = "Delete",
  danger = true,
}: {
  open: boolean;
  message: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  confirmLabel?: string;
  danger?: boolean;
}) {
  return (
    <Modal open={open} title="Please confirm" onClose={onCancel} size="sm">
      <div className="flex gap-3">
        <AlertTriangle className="h-6 w-6 shrink-0 text-amber-500" />
        <div className="text-sm">{message}</div>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant={danger ? "danger" : "primary"} loading={loading} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-navy dark:text-white sm:text-2xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}

export function EmptyState({ text, icon, action }: { text: string; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-slate-500">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 dark:bg-slate-800 dark:ring-slate-700 [&_svg]:h-8 [&_svg]:w-8">
        {icon ?? <Inbox />}
      </span>
      <p className="text-sm font-medium">{text}</p>
      {action}
    </div>
  );
}

export function ErrorState({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-14 text-red-600">
      <AlertTriangle className="h-10 w-10" />
      <p className="text-sm">{text}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <div className={cn("flex justify-center py-14", className)}>
      <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
    </div>
  );
}

const STAT: Record<string, string> = {
  green: "bg-brand-50 text-brand-700 dark:bg-brand-900/30 dark:text-brand-300",
  navy: "bg-[#e7edf5] text-navy dark:bg-slate-800 dark:text-slate-200",
  amber: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300",
  red: "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300",
  blue: "bg-sky-50 text-sky-700 dark:bg-sky-900/30 dark:text-sky-300",
  violet: "bg-violet-50 text-violet-700 dark:bg-violet-900/30 dark:text-violet-300",
};

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "green",
  delta,
  onClick,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "green" | "navy" | "amber" | "red" | "blue" | "violet";
  delta?: number | null;
  onClick?: () => void;
}) {
  return (
    <Card className={cn("group p-4 transition hover:-translate-y-0.5 hover:shadow-lg", onClick && "cursor-pointer")} onClick={onClick}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">{label}</p>
          <p className="mt-1.5 truncate font-display text-[22px] font-bold leading-tight tracking-tight text-navy dark:text-white">{value}</p>
          <div className="mt-1 flex items-center gap-1.5 text-xs">
            {delta !== undefined && delta !== null && (
              <span className={cn("rounded-md px-1.5 py-0.5 font-semibold", delta >= 0 ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300" : "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300")}>
                {delta >= 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}%
              </span>
            )}
            {hint && <span className="truncate text-slate-500">{hint}</span>}
          </div>
        </div>
        {icon && <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl transition group-hover:scale-105 [&_svg]:h-5 [&_svg]:w-5", STAT[tone])}>{icon}</div>}
      </div>
    </Card>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: { value: string; label: ReactNode; count?: number }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto rounded-xl border border-[#e3eaf3] bg-white p-1 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {tabs.map((t) => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-sm font-medium transition",
            value === t.value ? "bg-navy text-white shadow-sm dark:bg-brand-600" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
          )}
        >
          {t.label}
          {t.count !== undefined && <span className={cn("rounded-full px-1.5 text-[11px]", value === t.value ? "bg-white/20" : "bg-slate-100 dark:bg-slate-800")}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint, className }: { label: string; children: ReactNode; hint?: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function FoodDot({ type }: { type: string }) {
  const color = type === "non_veg" ? "border-red-600" : type === "egg" ? "border-amber-500" : "border-emerald-600";
  const fill = type === "non_veg" ? "bg-red-600" : type === "egg" ? "bg-amber-500" : "bg-emerald-600";
  return (
    <span title={type} className={cn("inline-grid h-3.5 w-3.5 shrink-0 place-items-center rounded-[3px] border-[1.5px] bg-white", color)}>
      <span className={cn("h-1.5 w-1.5 rounded-full", fill)} />
    </span>
  );
}

export function Progress({ value, tone = "green" }: { value: number; tone?: "green" | "amber" | "red" | "navy" }) {
  const c = { green: "bg-brand-600", amber: "bg-amber-500", red: "bg-red-500", navy: "bg-navy" }[tone];
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
      <div className={cn("h-full rounded-full transition-all", c)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
