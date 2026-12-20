"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye, Pencil, Plus, Printer, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Badge, Button, Card, ConfirmDialog, EmptyState, ErrorState, Modal, PageHeader, Spinner } from "@/components/common/ui";
import { FormBuilder, type FieldDef } from "@/components/forms/FormBuilder";
import { api } from "@/lib/api";
import { downloadExport } from "@/lib/download";
import { useT } from "@/lib/i18n";
import { errorMessage, fmtDate, fmtDateTime, money, pretty, toneOf } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import type { Paginated, Row } from "@/types";

export interface Column {
  key: string;
  label: string;
  kind?: "text" | "money" | "date" | "datetime" | "badge" | "bool";
  render?: (row: Row) => ReactNode;
}

export interface RowAction {
  label: string;
  /** POST /<endpoint>/<id>/<path>/ */
  path: string;
  when?: (row: Row) => boolean;
  /** permission action needed (default "edit") */
  perm?: string;
  danger?: boolean;
  confirm?: string;
  /** ask for a free-text value first and send it as {field: value} */
  prompt?: { field: string; label: string };
  /** ask for a choice first, e.g. payment method */
  choice?: { field: string; label: string; options: { value: string; label: string }[] };
  /** ask for a record picked from an API list, e.g. vendor or delivery partner */
  choiceFrom?: { field: string; label: string; endpoint: string; labelKey?: string; params?: Record<string, string> };
}

function ChoiceFrom({ def, value, onChange }: { def: NonNullable<RowAction["choiceFrom"]>; value: string; onChange: (v: string) => void }) {
  const { data } = useQuery({
    queryKey: ["options", def.endpoint, def.params],
    queryFn: async () => (await api.get<Paginated<Row>>(`/${def.endpoint}/`, { params: { page_size: 200, ...def.params } })).data.results,
  });
  return (
    <div>
      <label htmlFor="act-choice-from" className="mb-1 block text-sm font-medium">{def.label}</label>
      <select id="act-choice-from" className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">-- Select --</option>
        {(data ?? []).map((r) => (
          <option key={r.id} value={r.id}>
            {String(r[def.labelKey ?? "name"] ?? r.id)}
          </option>
        ))}
      </select>
    </div>
  );
}

export interface FilterDef {
  name: string;
  label: string;
  options?: { value: string; label: string }[];
  optionsFrom?: { endpoint: string; labelKey?: string };
}

interface Props {
  title: string;
  subtitle?: string;
  endpoint: string;
  module: string;
  columns: Column[];
  fields?: FieldDef[];
  readOnly?: boolean;
  filters?: FilterDef[];
  /** date range filter on a DateField, e.g. "payment_date" -> payment_date__gte / __lte */
  dateFilter?: { name: string; label: string };
  prepare?: (v: Record<string, unknown>) => Record<string, unknown>;
  wideForm?: boolean;
  allowCreate?: boolean;
  allowEdit?: boolean;
  allowDelete?: boolean;
  editWhen?: (row: Row) => boolean;
  deleteWhen?: (row: Row) => boolean;
  baseParams?: Record<string, string>;
  actions?: RowAction[];
  rowActions?: (row: Row) => ReactNode;
  headerActions?: ReactNode;
  detailHref?: (row: Row) => string;
  createLabel?: string;
  exportable?: boolean;
  /** custom create / edit form (documents with item lines); call done() after saving */
  renderForm?: (p: { initial: Row | null; done: () => void; cancel: () => void }) => ReactNode;
  /** size of the form modal */
  formSize?: "md" | "lg" | "xl";
}

const LONG = new Set(["description", "purpose", "subject", "message", "summary", "services", "reason", "remarks", "address", "notes", "note", "title", "rules", "resolution", "action_taken"]);
const RAW = new Set(["username", "email", "reference", "code", "sku", "invoice_no", "contract_no", "number", "receipt_no", "ticket_no", "booking_no", "member_code", "staff_code", "asset_code", "month", "ifsc", "pass_code", "gate", "unit", "level"]);
const CODE = /^[a-z]+(_[a-z]+)*$/;

function Cell({ row, col }: { row: Row; col: Column }) {
  if (col.render) return <>{col.render(row)}</>;
  const label = row[`${col.key}_label`];
  const v = row[col.key];
  if (label !== undefined && label !== null && !col.kind) return <>{String(label)}</>;
  if (v === null || v === undefined || v === "") return <span className="text-slate-400">—</span>;
  switch (col.kind) {
    case "money":
      return <>{money(v)}</>;
    case "date":
      return <>{fmtDate(v)}</>;
    case "datetime":
      return <>{fmtDateTime(v)}</>;
    case "badge":
      return <Badge tone={toneOf(v)}>{pretty(v)}</Badge>;
    case "bool":
      return <Badge tone={v ? "green" : "slate"}>{v ? "Yes" : "No"}</Badge>;
    default:
      if (typeof v === "boolean") return <>{v ? "Yes" : "No"}</>;
      if (typeof v === "string" && CODE.test(v) && !RAW.has(col.key)) return <>{pretty(v)}</>;
      if (typeof v === "string" && /^\d{2}:\d{2}:\d{2}/.test(v)) return <>{v.slice(0, 5)}</>;
      return <>{String(v)}</>;
  }
}

function CrudInner({
  title, subtitle, endpoint, module, columns, fields = [], readOnly, filters = [], dateFilter, prepare, wideForm, allowCreate = true, allowEdit = true, allowDelete = true,
  editWhen, deleteWhen, baseParams, actions = [], rowActions, headerActions, detailHref, createLabel, exportable = true, renderForm, formSize,
}: Props) {
  const t = useT();
  const qc = useQueryClient();
  const can = useAuth((s) => s.can);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filterVals, setFilterVals] = useState<Record<string, string>>({});
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [editing, setEditing] = useState<Row | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [pending, setPending] = useState<{ row: Row; action: RowAction } | null>(null);
  const [promptValue, setPromptValue] = useState("");
  const [serverErrors, setServerErrors] = useState<Record<string, string[] | string> | null>(null);

  const dateParams = dateFilter ? { [`${dateFilter.name}__gte`]: from || undefined, [`${dateFilter.name}__lte`]: to || undefined } : {};
  const params = { ...baseParams, page, search: search || undefined, ...dateParams, ...Object.fromEntries(Object.entries(filterVals).filter(([, v]) => v)) };
  const list = useQuery({
    queryKey: [endpoint, params],
    queryFn: async () => (await api.get<Paginated<Row>>(`/${endpoint}/`, { params })).data,
    placeholderData: (prev) => prev,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: [endpoint] });

  const save = useMutation({
    mutationFn: async (values: Record<string, unknown>) => {
      const body = prepare ? prepare(values) : values;
      let payload: unknown = body;
      if (Object.values(body).some((v) => v instanceof File)) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(body)) {
          if (v === null || v === undefined) continue;
          fd.append(k, v instanceof File ? v : typeof v === "object" ? JSON.stringify(v) : String(v));
        }
        payload = fd;
      }
      return editing ? api.patch(`/${endpoint}/${editing.id}/`, payload) : api.post(`/${endpoint}/`, payload);
    },
    onSuccess: () => {
      toast.success(editing ? "Updated successfully" : "Created successfully");
      refresh();
      setFormOpen(false);
      setEditing(null);
      setServerErrors(null);
    },
    onError: (e: unknown) => {
      const data = (e as { response?: { data?: { errors?: Record<string, string[]> } } }).response?.data;
      setServerErrors(data?.errors ?? null);
      toast.error(errorMessage(e));
    },
  });

  const remove = useMutation({
    mutationFn: async (row: Row) => api.delete(`/${endpoint}/${row.id}/`),
    onSuccess: () => {
      toast.success("Deleted");
      refresh();
      setDeleting(null);
    },
    onError: (e) => {
      toast.error(errorMessage(e));
      setDeleting(null);
    },
  });

  const bulk = useMutation({
    mutationFn: async () => (await api.post(`/${endpoint}/bulk-delete/`, { ids: selected })).data as { deleted: number },
    onSuccess: (d) => {
      toast.success(`${d.deleted} record(s) deleted`);
      setSelected([]);
      setBulkOpen(false);
      refresh();
    },
    onError: (e) => {
      toast.error(errorMessage(e));
      setBulkOpen(false);
    },
  });

  const runAction = useMutation({
    mutationFn: async ({ row, action, value }: { row: Row; action: RowAction; value?: string }) =>
      api.post(`/${endpoint}/${row.id}/${action.path}/`, action.prompt || action.choice || action.choiceFrom ? { [(action.prompt ?? action.choice ?? action.choiceFrom)!.field]: value } : {}),
    onSuccess: (_d, v) => {
      toast.success(`${v.action.label} — done`);
      setPending(null);
      setPromptValue("");
      qc.invalidateQueries();
    },
    onError: (e) => {
      toast.error(errorMessage(e));
      setPending(null);
    },
  });

  const startAction = (row: Row, action: RowAction) => {
    if (action.prompt || action.choice || action.choiceFrom || action.confirm) {
      setPromptValue(action.choice ? action.choice.options[0].value : "");
      setPending({ row, action });
    } else runAction.mutate({ row, action });
  };

  const hasForm = fields.length > 0 || !!renderForm;
  const canCreate = !readOnly && allowCreate && hasForm && can(module, "create");
  const canEditAny = !readOnly && allowEdit && hasForm && can(module, "edit");
  const canDeleteAny = !readOnly && allowDelete && can(module, "delete");
  const canExport = exportable && can(module, "export");
  const total = list.data?.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / 20));
  const hasRowControls = canEditAny || canDeleteAny || actions.length > 0 || !!rowActions || !!detailHref;
  const rows = list.data?.results ?? [];
  const allChecked = rows.length > 0 && rows.every((r) => selected.includes(r.id));

  return (
    <div>
      <PageHeader
        title={title}
        subtitle={subtitle}
        actions={
          <>
            {headerActions}
            {canCreate && (
              <Button
                onClick={() => {
                  setEditing(null);
                  setServerErrors(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> {createLabel ?? t("add")}
              </Button>
            )}
          </>
        }
      />
      <Card className="print:shadow-none">
        <div className="no-print flex flex-wrap items-center gap-2.5 rounded-t-2xl border-b border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/30">
          <div className="relative w-full max-w-xs">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              className="input pl-9"
              placeholder={t("search")}
              aria-label="Search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          {filters.map((f) => (
            <FilterSelect key={f.name} def={f} value={filterVals[f.name] ?? ""} onChange={(v) => { setFilterVals((p) => ({ ...p, [f.name]: v })); setPage(1); }} />
          ))}
          {dateFilter && (
            <div className="flex items-center gap-1 text-sm">
              <span className="text-slate-500">{dateFilter.label}</span>
              <input type="date" aria-label={`${dateFilter.label} from`} className="input !w-auto" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
              <span>–</span>
              <input type="date" aria-label={`${dateFilter.label} to`} className="input !w-auto" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
            </div>
          )}
          <div className="ml-auto flex items-center gap-2">
            {selected.length > 0 && canDeleteAny && (
              <Button variant="danger" onClick={() => setBulkOpen(true)}>
                <Trash2 className="h-4 w-4" /> Delete ({selected.length})
              </Button>
            )}
            {canExport && (
              <details className="relative">
                <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium transition hover:border-brand-500 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-900">
                  <Download className="h-4 w-4" /> Export
                </summary>
                <div className="absolute right-0 z-20 mt-1 w-40 animate-pop rounded-xl border border-slate-200 bg-white p-1 text-sm shadow-xl dark:border-slate-700 dark:bg-slate-900">
                  {(["xlsx", "csv", "pdf"] as const).map((f) => (
                    <button key={f} className="block w-full rounded px-3 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-slate-800" onClick={() => downloadExport(`/${endpoint}/`, { ...params, page: undefined }, f)}>
                      {f === "xlsx" ? "Excel (.xlsx)" : f === "csv" ? "CSV" : "PDF"}
                    </button>
                  ))}
                </div>
              </details>
            )}
            <Button variant="secondary" aria-label="Print" title="Print" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div id="printable">
          {list.isLoading ? (
            <Spinner />
          ) : list.isError ? (
            <ErrorState text={errorMessage(list.error)} onRetry={() => list.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState text={t("noData")} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-white text-[11px] uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                  <tr>
                    {canDeleteAny && (
                      <th className="no-print w-8 px-3 py-3">
                        <input type="checkbox" aria-label="Select all" checked={allChecked} onChange={(e) => setSelected(e.target.checked ? rows.map((r) => r.id) : [])} />
                      </th>
                    )}
                    {columns.map((c) => (
                      <th key={c.key} className="whitespace-nowrap px-4 py-3 font-semibold">
                        {c.label}
                      </th>
                    ))}
                    {hasRowControls && <th className="no-print px-4 py-3 text-right font-medium">{t("actions")}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {rows.map((row) => {
                    const mayEdit = canEditAny && (!editWhen || editWhen(row));
                    const mayDelete = canDeleteAny && (!deleteWhen || deleteWhen(row));
                    return (
                      <tr key={row.id} className={`group transition-colors hover:bg-brand-50/60 dark:hover:bg-slate-800/40 ${selected.includes(row.id) ? "bg-brand-50/70" : ""}`}>
                        {canDeleteAny && (
                          <td className="no-print px-3 py-3">
                            <input type="checkbox" aria-label="Select row" checked={selected.includes(row.id)} onChange={(e) => setSelected((p) => (e.target.checked ? [...p, row.id] : p.filter((x) => x !== row.id)))} />
                          </td>
                        )}
                        {columns.map((c, ci) => (
                          <td key={c.key} className={`${LONG.has(c.key) ? "max-w-[260px] truncate px-4 py-3" : "whitespace-nowrap px-4 py-3"} ${ci === 0 ? "font-medium text-slate-900 dark:text-white" : "text-slate-600 dark:text-slate-300"}`} title={LONG.has(c.key) ? String(row[c.key] ?? "") : undefined}>
                            <Cell row={row} col={c} />
                          </td>
                        ))}
                        {hasRowControls && (
                          <td className="no-print whitespace-nowrap px-4 py-3">
                            <div className="flex items-center justify-end gap-1">
                            {actions
                              .filter((a) => (!a.when || a.when(row)) && can(module, a.perm ?? "edit"))
                              .map((a) => (
                                <button
                                  key={a.path}
                                  className={`rounded-md border px-2 py-1 text-xs font-medium transition ${a.danger ? "border-red-200 bg-white text-red-600 hover:border-red-400 hover:bg-red-50 dark:bg-transparent" : "border-brand-600/30 bg-white text-brand-700 hover:border-brand-600 hover:bg-brand-50 dark:bg-transparent"}`}
                                  onClick={() => startAction(row, a)}
                                >
                                  {a.label}
                                </button>
                              ))}
                            {rowActions?.(row)}
                            {detailHref && (
                              <Link href={detailHref(row)} aria-label="View" title="View details" className="rounded-lg p-1.5 text-brand-700 transition hover:bg-brand-100 dark:hover:bg-slate-700">
                                <Eye className="h-4 w-4" />
                              </Link>
                            )}
                            {mayEdit && (
                              <button
                                aria-label="Edit"
                                title="Edit"
                                className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
                                onClick={() => {
                                  setEditing(row);
                                  setServerErrors(null);
                                  setFormOpen(true);
                                }}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                            )}
                            {mayDelete && (
                              <button aria-label="Delete" title="Delete" className="rounded-lg p-1.5 text-red-600 transition hover:bg-red-100 dark:hover:bg-red-900/20" onClick={() => setDeleting(row)}>
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-800/30">
          <span className="text-slate-500">
            {total > 0 ? <>Showing <b className="text-slate-700 dark:text-slate-200">{(page - 1) * 20 + 1}–{Math.min(page * 20, total)}</b> of <b className="text-slate-700 dark:text-slate-200">{total}</b> records</> : "0 records"}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="secondary" className="!px-3 !py-1.5" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              {t("prev")}
            </Button>
            <span className="rounded-lg bg-white px-3 py-1.5 font-medium ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700">
              {page} / {pages}
            </span>
            <Button variant="secondary" className="!px-3 !py-1.5" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
              {t("next")}
            </Button>
          </div>
        </div>
      </Card>

      <Modal open={formOpen} title={`${editing ? t("edit") : t("add")} — ${title}`} onClose={() => setFormOpen(false)} wide={wideForm} size={formSize}>
        {renderForm ? (
          <div key={editing?.id ?? "new"}>
            {renderForm({
              initial: editing,
              done: () => {
                refresh();
                setFormOpen(false);
                setEditing(null);
              },
              cancel: () => setFormOpen(false),
            })}
          </div>
        ) : (
          <FormBuilder key={editing?.id ?? "new"} fields={fields} initial={editing} submitting={save.isPending} serverErrors={serverErrors} onCancel={() => setFormOpen(false)} onSubmit={(v) => save.mutate(v)} />
        )}
      </Modal>

      <ConfirmDialog open={!!deleting} message={t("confirmDelete")} loading={remove.isPending} onCancel={() => setDeleting(null)} onConfirm={() => deleting && remove.mutate(deleting)} />
      <ConfirmDialog open={bulkOpen} message={`Delete ${selected.length} selected record(s)?`} loading={bulk.isPending} onCancel={() => setBulkOpen(false)} onConfirm={() => bulk.mutate()} />

      <Modal open={!!pending} title={pending?.action.label ?? ""} onClose={() => setPending(null)}>
        {pending && (
          <div className="space-y-4">
            <p className="text-sm">{pending.action.confirm ?? `${pending.action.label}?`}</p>
            {pending.action.prompt && (
              <div>
                <label htmlFor="act-prompt" className="mb-1 block text-sm font-medium">{pending.action.prompt.label}</label>
                <textarea id="act-prompt" rows={3} className="input" value={promptValue} onChange={(e) => setPromptValue(e.target.value)} />
              </div>
            )}
            {pending.action.choiceFrom && <ChoiceFrom def={pending.action.choiceFrom} value={promptValue} onChange={setPromptValue} />}
            {pending.action.choice && (
              <div>
                <label htmlFor="act-choice" className="mb-1 block text-sm font-medium">{pending.action.choice.label}</label>
                <select id="act-choice" className="input" value={promptValue} onChange={(e) => setPromptValue(e.target.value)}>
                  {pending.action.choice.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPending(null)}>Cancel</Button>
              <Button variant={pending.action.danger ? "danger" : "primary"} loading={runAction.isPending} onClick={() => runAction.mutate({ row: pending.row, action: pending.action, value: promptValue })}>
                {pending.action.label}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function NoAccess() {
  return (
    <div className="grid place-items-center py-24 text-center text-slate-500">
      <div>
        <p className="text-lg font-semibold text-slate-700 dark:text-slate-200">No access</p>
        <p className="text-sm">Your role does not include this section. Ask the pharmacy owner / admin if you need it.</p>
      </div>
    </div>
  );
}

export function CrudPage(props: Props) {
  const allowed = useAuth((s) => s.can(props.module, "view"));
  return allowed ? <CrudInner {...props} /> : <NoAccess />;
}

function FilterSelect({ def, value, onChange }: { def: FilterDef; value: string; onChange: (v: string) => void }) {
  const { data } = useQuery({
    queryKey: ["filter-options", def.optionsFrom?.endpoint],
    enabled: !!def.optionsFrom,
    staleTime: 60_000,
    queryFn: async () => (await api.get<Paginated<Row>>(`/${def.optionsFrom!.endpoint}/`, { params: { page_size: 200 } })).data.results,
  });
  const opts = def.options ?? (data ?? []).map((r) => ({ value: r.id, label: String(r[def.optionsFrom?.labelKey ?? "name"] ?? r.id) }));
  return (
    <select className="input !w-auto" aria-label={def.label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{def.label}: All</option>
      {opts.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
