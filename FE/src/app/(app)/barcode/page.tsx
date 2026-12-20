"use client";

import { useQuery } from "@tanstack/react-query";
import JsBarcode from "jsbarcode";
import { Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Card, PageHeader } from "@/components/common/ui";
import { NoAccess } from "@/components/tables/CrudPage";
import { api } from "@/lib/api";
import { money } from "@/lib/utils";
import { useAuth } from "@/store/auth";
import type { Paginated, Row } from "@/types";

function Code({ value }: { value: string }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => { if (ref.current && value) { try { JsBarcode(ref.current, value, { format: "CODE128", height: 34, width: 1.4, fontSize: 10, margin: 0 }); } catch { /* invalid */ } } }, [value]);
  return <svg ref={ref} />;
}

export default function Page() {
  const can = useAuth((s) => s.can);
  const [q, setQ] = useState("");
  const [sel, setSel] = useState<Row | null>(null);
  const [count, setCount] = useState(12);
  const [size, setSize] = useState("38x25");
  const list = useQuery({ queryKey: ["barcode-meds", q], queryFn: async () => (await api.get<Paginated<Row>>("/medicines/", { params: { search: q || undefined, page_size: 8 } })).data.results, enabled: can("barcode", "view") });
  if (!can("barcode", "view")) return <NoAccess />;
  const code = sel ? String(sel.barcode || sel.sku) : "";
  const [w, h] = size.split("x").map(Number);
  return (
    <div>
      <PageHeader title="Barcode & shelf labels" subtitle="Generate Code-128 labels for medicines without a manufacturer barcode" />
      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <Card className="no-print space-y-3 p-4">
          <input className="input" placeholder="Search medicine…" value={q} onChange={(e) => setQ(e.target.value)} />
          <ul className="max-h-72 divide-y overflow-auto rounded-xl border">{list.data?.map((m) => <li key={m.id}><button className={`block w-full px-3 py-2 text-left text-sm hover:bg-brand-50 ${sel?.id === m.id ? "bg-brand-50 font-semibold" : ""}`} onClick={() => setSel(m)}>{String(m.name)} {String(m.strength)}<div className="text-xs text-slate-500">{String(m.barcode || m.sku)}</div></button></li>)}</ul>
          <div className="grid grid-cols-2 gap-3"><div><label className="label">Labels</label><input type="number" min={1} max={200} className="input" value={count} onChange={(e) => setCount(Number(e.target.value))} /></div>
            <div><label className="label">Label size (mm)</label><select className="input" value={size} onChange={(e) => setSize(e.target.value)}><option>38x25</option><option>50x30</option><option>60x40</option></select></div></div>
          <Button disabled={!sel} onClick={() => window.print()}><Printer className="h-4 w-4" /> Print labels</Button>
        </Card>
        <Card className="p-4">
          {!sel ? <p className="py-16 text-center text-slate-500">Choose a medicine to preview its labels.</p> : (
            <div id="printable" className="flex flex-wrap gap-2">
              {Array.from({ length: Math.min(count, 200) }).map((_, i) => (
                <div key={i} className="flex flex-col items-center justify-center overflow-hidden rounded border border-dashed border-slate-300 p-1 text-center" style={{ width: `${w * 3.78}px`, height: `${h * 3.78}px` }}>
                  <div className="w-full truncate text-[9px] font-bold">{String(sel.name)} {String(sel.strength)}</div>
                  <Code value={code} />
                  <div className="text-[9px]">MRP {money(sel.mrp)}</div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
