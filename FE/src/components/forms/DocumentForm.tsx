"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/common/ui";
import { api } from "@/lib/api";
import { errorMessage, money, uid } from "@/lib/utils";
import type { Paginated, Row } from "@/types";

export interface DocField {
  name: string;
  label: string;
  type?: "text" | "number" | "date" | "select" | "textarea" | "checkbox" | "time";
  options?: { value: string; label: string }[];
  optionsFrom?: { endpoint: string; labelKey?: string; params?: Record<string, string> };
  required?: boolean;
  default?: string | number | boolean;
  /** width in the line table, e.g. "w-28" */
  width?: string;
  full?: boolean;
}

type Line = Record<string, unknown> & { _k: string };

function useOptions(f: DocField) {
  const q = useQuery({
    queryKey: ["options", f.optionsFrom?.endpoint, f.optionsFrom?.params],
    enabled: !!f.optionsFrom,
    staleTime: 60_000,
    queryFn: async () => (await api.get<Paginated<Row>>(`/${f.optionsFrom!.endpoint}/`, { params: { page_size: 500, ...f.optionsFrom!.params } })).data.results,
  });
  return { rows: q.data ?? [], options: f.options ?? (q.data ?? []).map((r) => ({ value: r.id, label: String(r[f.optionsFrom?.labelKey ?? "name"] ?? r.id) })) };
}

function Input({ f, value, onChange, compact }: { f: DocField; value: unknown; onChange: (v: unknown, row?: Row) => void; compact?: boolean }) {
  const { options, rows } = useOptions(f);
  const cls = `input ${compact ? "!py-1.5" : ""}`;
  if (f.type === "select")
    return (
      <select className={cls} value={String(value ?? "")} onChange={(e) => onChange(e.target.value || null, rows.find((r) => r.id === e.target.value))} aria-label={f.label}>
        <option value="">— {f.label} —</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  if (f.type === "textarea") return <textarea className={cls} rows={2} value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} aria-label={f.label} />;
  if (f.type === "checkbox")
    return (
      <label className="flex items-center gap-2 pt-2 text-sm">
        <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} /> {f.label}
      </label>
    );
  return <input className={cls} type={f.type ?? "text"} step={f.type === "number" ? "any" : undefined} value={value === null || value === undefined ? "" : String(value)} onChange={(e) => onChange(e.target.value)} aria-label={f.label} />;
}

/**
 * Header fields + item lines (purchase request / order, GRN, transfer, combo, recipe ...).
 * Sends {...header, items: [...]} as JSON; the server re-creates the lines on edit.
 */
export function DocumentForm({
  endpoint, initial, header, lines, itemsKey = "items", lineLabel = "Items", onDone, onCancel, amount, onLinePick, prepare, submitLabel,
}: {
  endpoint: string;
  initial: Row | null;
  header: DocField[];
  lines: DocField[];
  itemsKey?: string;
  lineLabel?: string;
  onDone: (saved: Row) => void;
  onCancel: () => void;
  /** amount of one line (shown + summed) */
  amount?: (l: Record<string, unknown>) => number;
  /** fill other line fields when the first select changes (e.g. ingredient -> unit price) */
  onLinePick?: (field: string, row: Row | undefined, line: Record<string, unknown>) => Record<string, unknown>;
  prepare?: (body: Record<string, unknown>) => Record<string, unknown>;
  submitLabel?: string;
}) {
  const [head, setHead] = useState<Record<string, unknown>>(() => Object.fromEntries(header.map((f) => [f.name, initial ? initial[f.name] ?? "" : f.default ?? ""])));
  const blank = (): Line => ({ _k: uid(), ...Object.fromEntries(lines.map((f) => [f.name, f.default ?? ""])) });
  const [rows, setRows] = useState<Line[]>(() => {
    const init = (initial?.[itemsKey] as Record<string, unknown>[] | undefined) ?? [];
    return init.length ? init.map((r) => ({ _k: uid(), ...Object.fromEntries(lines.map((f) => [f.name, r[f.name] ?? ""])) })) : [blank()];
  });

  const save = useMutation({
    mutationFn: async () => {
      for (const f of header) if (f.required && (head[f.name] === "" || head[f.name] === null)) throw new Error(`${f.label} is required`);
      const items = rows
        .filter((r) => lines.some((f) => f.required && r[f.name]))
        .map((r) => Object.fromEntries(lines.map((f) => [f.name, r[f.name] === "" ? (f.type === "number" ? 0 : f.type === "select" || f.type === "date" ? null : "") : r[f.name]])));
      if (!items.length) throw new Error(`Add at least one line in ${lineLabel}`);
      const nullable = new Set(["select", "date", "time"]);
      const h = Object.fromEntries(
        header.filter((f) => !(f.type === "number" && head[f.name] === "")).map((f) => [f.name, head[f.name] === "" && nullable.has(f.type ?? "text") ? null : head[f.name]]),
      );
      const body = prepare ? prepare({ ...h, [itemsKey]: items }) : { ...h, [itemsKey]: items };
      return initial ? (await api.patch<Row>(`/${endpoint}/${initial.id}/`, body)).data : (await api.post<Row>(`/${endpoint}/`, body)).data;
    },
    onSuccess: (r) => {
      toast.success(initial ? "Updated" : "Saved");
      onDone(r);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const total = amount ? rows.reduce((s, r) => s + (amount(r) || 0), 0) : null;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        {header.map((f) => (
          <div key={f.name} className={f.full || f.type === "textarea" ? "sm:col-span-3" : ""}>
            {f.type !== "checkbox" && (
              <label className="label">
                {f.label}
                {f.required && <span className="text-red-500"> *</span>}
              </label>
            )}
            <Input f={f} value={head[f.name]} onChange={(v) => setHead((h) => ({ ...h, [f.name]: v }))} />
          </div>
        ))}
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h4 className="font-semibold text-navy dark:text-white">{lineLabel}</h4>
          <Button variant="soft" size="sm" onClick={() => setRows((r) => [...r, blank()])}>
            <Plus className="h-4 w-4" /> Add line
          </Button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wider text-slate-500 dark:bg-slate-800">
              <tr>
                {lines.map((f) => (
                  <th key={f.name} className={`px-2 py-2 font-semibold ${f.width ?? ""}`}>
                    {f.label}
                  </th>
                ))}
                {amount && <th className="w-28 px-2 py-2 text-right font-semibold">Amount</th>}
                <th className="w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((r) => (
                <tr key={r._k}>
                  {lines.map((f) => (
                    <td key={f.name} className={`px-2 py-1.5 ${f.width ?? ""}`}>
                      <Input
                        compact
                        f={f}
                        value={r[f.name]}
                        onChange={(v, picked) =>
                          setRows((all) =>
                            all.map((x) => {
                              if (x._k !== r._k) return x;
                              const next = { ...x, [f.name]: v };
                              return onLinePick ? ({ ...next, ...onLinePick(f.name, picked, next) } as Line) : next;
                            }),
                          )
                        }
                      />
                    </td>
                  ))}
                  {amount && <td className="px-2 py-1.5 text-right font-medium">{money(amount(r))}</td>}
                  <td className="px-1">
                    <button aria-label="Remove line" className="rounded p-1.5 text-red-500 hover:bg-red-50 disabled:opacity-30" disabled={rows.length === 1} onClick={() => setRows((all) => all.filter((x) => x._k !== r._k))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
            {total !== null && (
              <tfoot className="bg-cream font-semibold dark:bg-slate-800">
                <tr>
                  <td className="px-2 py-2 text-right" colSpan={lines.length}>
                    Total (before tax & charges)
                  </td>
                  <td className="px-2 py-2 text-right">{money(total)}</td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button loading={save.isPending} onClick={() => save.mutate()}>
          {submitLabel ?? (initial ? "Update" : "Save")}
        </Button>
      </div>
    </div>
  );
}
