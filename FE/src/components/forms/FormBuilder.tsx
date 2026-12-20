"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useForm, type FieldValues } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/common/ui";
import { api } from "@/lib/api";
import type { Paginated, Row } from "@/types";

export interface FieldDef {
  name: string;
  label: string;
  type?: "text" | "email" | "password" | "number" | "date" | "time" | "datetime-local" | "textarea" | "select" | "checkbox" | "tel" | "file" | "permissions";
  required?: boolean;
  options?: { value: string; label: string }[];
  /** load select options from an API list endpoint */
  optionsFrom?: { endpoint: string; labelKey?: string; params?: Record<string, string> };
  help?: string;
  createOnly?: boolean;
  min?: number;
  pattern?: { regex: RegExp; message: string };
  full?: boolean;
  /** initial value when creating a new record */
  default?: string | boolean;
}

export function buildSchema(fields: FieldDef[], isEdit: boolean) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    if (f.createOnly && isEdit) continue;
    if (f.type === "checkbox") {
      shape[f.name] = z.boolean().optional();
      continue;
    }
    if (f.type === "permissions") {
      shape[f.name] = z.record(z.string(), z.array(z.string())).optional();
      continue;
    }
    if (f.type === "file") {
      shape[f.name] = z.any().optional();
      continue;
    }
    shape[f.name] = z.string().superRefine((val, ctx) => {
      const add = (message: string) => ctx.addIssue({ code: "custom", message });
      if (!val) {
        if (f.required) add(`${f.label} is required`);
        return;
      }
      if (f.type === "email" && !/^\S+@\S+\.\S+$/.test(val)) add("Enter a valid email");
      if (f.type === "number" && isNaN(Number(val))) add("Enter a number");
      if (f.type === "number" && f.min !== undefined && Number(val) < f.min) add(`Minimum ${f.min}`);
      if (f.type !== "number" && f.min && val.length < f.min) add(`Minimum ${f.min} characters`);
      if (f.pattern && !f.pattern.regex.test(val)) add(f.pattern.message);
    });
  }
  return z.object(shape);
}

function PermissionMatrix({ value, onChange }: { value: Record<string, string[]>; onChange: (v: Record<string, string[]>) => void }) {
  const { data } = useQuery({
    queryKey: ["permission-catalog"],
    queryFn: async () => (await api.get<{ modules: string[]; actions: string[] }>("/permissions/")).data,
  });
  if (!data) return <p className="text-sm text-slate-500">Loading...</p>;
  const toggle = (m: string, a: string) => {
    const cur = value[m] ?? [];
    const next = cur.includes(a) ? cur.filter((x) => x !== a) : [...cur, a];
    const out = { ...value, [m]: next };
    if (next.length === 0) delete out[m];
    onChange(out);
  };
  return (
    <div className="max-h-72 overflow-auto rounded-lg border border-slate-200 dark:border-slate-700">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-slate-50 text-xs uppercase dark:bg-slate-800">
          <tr>
            <th className="px-3 py-2 text-left">Module</th>
            {data.actions.map((a) => (
              <th key={a} className="px-2 py-2">{a}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.modules.map((m) => (
            <tr key={m} className="border-t border-slate-100 dark:border-slate-800">
              <td className="px-3 py-1.5 capitalize">{m}</td>
              {data.actions.map((a) => (
                <td key={a} className="text-center">
                  <input type="checkbox" aria-label={`${m} ${a}`} checked={(value[m] ?? []).includes(a)} onChange={() => toggle(m, a)} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SelectOptions({ f, value, register }: { f: FieldDef; value?: string; register: ReturnType<typeof useForm>["register"] }) {
  const { data } = useQuery({
    queryKey: ["options", f.optionsFrom?.endpoint, f.optionsFrom?.params],
    enabled: !!f.optionsFrom,
    staleTime: 60_000,
    queryFn: async () => (await api.get<Paginated<Row>>(`/${f.optionsFrom!.endpoint}/`, { params: { page_size: 200, ...f.optionsFrom!.params } })).data.results,
  });
  const key = f.optionsFrom?.labelKey ?? "name";
  const opts = f.options ?? (data ?? []).map((r) => ({ value: r.id, label: String(r[key] ?? r.id) }));
  return (
    <select id={f.name} className="input" defaultValue={value} {...register(f.name)}>
      <option value="">-- Select --</option>
      {opts.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function FormBuilder({
  fields,
  initial,
  onSubmit,
  onCancel,
  submitting,
  serverErrors,
  submitLabel = "Save",
}: {
  fields: FieldDef[];
  initial?: Row | null;
  onSubmit: (values: Record<string, unknown>) => void;
  onCancel: () => void;
  submitting?: boolean;
  serverErrors?: Record<string, string[] | string> | null;
  submitLabel?: string;
}) {
  const isEdit = !!initial;
  const visible = fields.filter((f) => !(f.createOnly && isEdit));
  const schema = useMemo(() => buildSchema(fields, isEdit), [fields, isEdit]);
  const defaults = useMemo(() => {
    const d: FieldValues = {};
    for (const f of visible) {
      const v = initial ? initial[f.name] : f.default;
      if (f.type === "file") continue;
      d[f.name] = f.type === "checkbox" ? Boolean(v ?? false) : f.type === "permissions" ? (v ?? {}) : v == null ? "" : f.type === "time" ? String(v).slice(0, 5) : f.type === "datetime-local" ? String(v).slice(0, 16) : String(v);
    }
    return d;
  }, [initial, visible]);

  const { register, handleSubmit, formState, watch, setValue } = useForm<FieldValues>({ resolver: zodResolver(schema), defaultValues: defaults });

  const submit = handleSubmit((values) => {
    const out: Record<string, unknown> = {};
    for (const f of visible) {
      const v = values[f.name];
      if (f.type === "checkbox") out[f.name] = !!v;
      else if (f.type === "permissions") out[f.name] = v ?? {};
      else if (f.type === "file") {
        const file = (v as FileList | undefined)?.[0];
        if (file) out[f.name] = file;
      } else if (v === "" || v == null) {
        if (f.type === "number") continue; // let the server default apply
        if (f.type === "select" && f.options && !f.optionsFrom) {
          // a fixed choice list (relation, gender ...): blank means "not chosen", which these fields store as ""
          if (isEdit || f.required) out[f.name] = "";
          continue;
        }
        out[f.name] = f.required ? v : f.type === "select" || f.type === "date" || f.type === "time" || f.type === "datetime-local" ? null : "";
      } else out[f.name] = v;
    }
    onSubmit(out);
  });

  const errFor = (name: string) => {
    const local = formState.errors[name]?.message as string | undefined;
    const srv = serverErrors?.[name];
    return local ?? (Array.isArray(srv) ? srv[0] : srv);
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        {visible.map((f) => (
          <div key={f.name} className={f.full || f.type === "textarea" || f.type === "permissions" ? "sm:col-span-2" : ""}>
            {f.type === "permissions" ? (
              <>
                <label className="mb-1 block text-sm font-medium">{f.label}</label>
                <PermissionMatrix value={watch(f.name) ?? {}} onChange={(v) => setValue(f.name, v, { shouldDirty: true })} />
              </>
            ) : f.type === "checkbox" ? (
              <label className="flex items-center gap-2 pt-6 text-sm">
                <input type="checkbox" className="h-4 w-4" {...register(f.name)} />
                {f.label}
              </label>
            ) : (
              <>
                <label htmlFor={f.name} className="mb-1 block text-sm font-medium">
                  {f.label}
                  {f.required && <span className="text-red-500"> *</span>}
                </label>
                {f.type === "select" ? (
                  <SelectOptions f={f} value={defaults[f.name]} register={register} />
                ) : f.type === "textarea" ? (
                  <textarea id={f.name} rows={3} className="input" {...register(f.name)} />
                ) : f.type === "file" ? (
                  <input id={f.name} type="file" className="input" {...register(f.name)} />
                ) : (
                  <input id={f.name} type={f.type ?? "text"} step={f.type === "number" ? "any" : undefined} className="input" autoComplete="off" {...register(f.name)} />
                )}
              </>
            )}
            {f.help && !errFor(f.name) && <p className="mt-1 text-xs text-slate-500">{f.help}</p>}
            {errFor(f.name) && <p className="mt-1 text-xs text-red-600">{errFor(f.name)}</p>}
          </div>
        ))}
      </div>
      {typeof serverErrors?.non_field_errors !== "undefined" && <p className="text-sm text-red-600">{String(serverErrors.non_field_errors)}</p>}
      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={submitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
