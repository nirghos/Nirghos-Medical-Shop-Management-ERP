"use client";

import { Upload } from "lucide-react";
import MedArt from "@/components/common/MedArt";
import Link from "next/link";
import { CrudPage } from "@/components/tables/CrudPage";
import type { FieldDef } from "@/components/forms/FormBuilder";
import { money } from "@/lib/utils";

export const MEDICINE_FIELDS: FieldDef[] = [
  { name: "name", label: "Medicine name", required: true },
  { name: "sku", label: "Medicine code / SKU", required: true },
  { name: "generic_name", label: "Generic name" },
  { name: "brand", label: "Brand name" },
  { name: "composition", label: "Composition", full: true },
  { name: "category", label: "Category", type: "select", optionsFrom: { endpoint: "categories" } },
  { name: "manufacturer", label: "Manufacturer", type: "select", optionsFrom: { endpoint: "manufacturers" } },
  { name: "strength", label: "Strength", help: "e.g. 500mg" },
  { name: "dosage_form", label: "Dosage form", type: "select", default: "Tablet", options: ["Tablet", "Capsule", "Syrup", "Suspension", "Injection", "Ointment", "Cream", "Gel", "Drops", "Inhaler", "Powder", "Lotion", "Spray", "Sachet", "Other"].map((v) => ({ value: v, label: v })) },
  { name: "barcode", label: "Barcode" },
  { name: "rack_location", label: "Rack / shelf" },
  { name: "purchase_unit", label: "Purchase unit", default: "Box" },
  { name: "sale_unit", label: "Sale unit", default: "Strip" },
  { name: "units_per_pack", label: "Units per pack", type: "number", default: "10", min: 1 },
  { name: "hsn_code", label: "HSN code", default: "3004" },
  { name: "gst_rate", label: "GST rate", type: "select", default: "12", options: ["0", "5", "12", "18", "28"].map((v) => ({ value: v, label: `${v}%` })) },
  { name: "mrp", label: "MRP (₹, incl. GST)", type: "number", required: true, min: 0 },
  { name: "purchase_price", label: "Purchase price (₹)", type: "number", min: 0 },
  { name: "sale_price", label: "Sale price (₹)", type: "number", min: 0, help: "Cannot exceed MRP" },
  { name: "min_stock", label: "Minimum stock", type: "number", default: "10" },
  { name: "max_stock", label: "Maximum stock", type: "number", default: "500" },
  { name: "schedule", label: "Drug schedule", type: "select", default: "none", help: "Use the verified drug master — H / H1 / X force prescription control",
    options: [{ value: "none", label: "OTC / not scheduled" }, { value: "H", label: "Schedule H" }, { value: "H1", label: "Schedule H1" }, { value: "X", label: "Schedule X" }] },
  { name: "prescription_required", label: "Prescription required", type: "checkbox" },
  { name: "cold_storage", label: "Cold storage required", type: "checkbox" },
  { name: "batch_tracking", label: "Batch tracking", type: "checkbox", default: true },
  { name: "expiry_tracking", label: "Expiry tracking", type: "checkbox", default: true },
  { name: "status", label: "Status", type: "select", default: "active", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] },
];

export default function MedicinesPage() {
  return (
    <CrudPage
      title="Medicine master" subtitle="All medicines you stock, with GST, schedule and pricing" endpoint="medicines" module="medicines" wideForm formSize="xl" createLabel="Add medicine"
      headerActions={<Link href="/medicines/import" className="inline-flex items-center gap-2 rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-sm font-semibold hover:border-brand-500"><Upload className="h-4 w-4" /> Import</Link>}
      columns={[
        { key: "name", label: "Medicine", render: (r) => (<span className="flex items-center gap-3"><MedArt form={String(r.dosage_form ?? "")} name={String(r.name ?? "")} size={36} /><span className="min-w-0"><span className="block font-medium">{String(r.name ?? "")}</span><span className="block text-xs text-slate-500">{String(r.strength ?? "") || String(r.generic_name ?? "")}</span></span></span>) }, { key: "dosage_form", label: "Form" }, { key: "category", label: "Category" },
        { key: "manufacturer", label: "Manufacturer" }, { key: "schedule", label: "Schedule", kind: "badge" }, { key: "gst_rate", label: "GST %" },
        { key: "mrp", label: "MRP", render: (r) => money(r.mrp) }, { key: "stock", label: "In stock" }, { key: "status", label: "Status", kind: "badge" },
      ]}
      fields={MEDICINE_FIELDS}
      filters={[{ name: "category", label: "Category", optionsFrom: { endpoint: "categories" } }, { name: "manufacturer", label: "Manufacturer", optionsFrom: { endpoint: "manufacturers" } },
        { name: "schedule", label: "Schedule", options: [{ value: "none", label: "OTC" }, { value: "H", label: "H" }, { value: "H1", label: "H1" }, { value: "X", label: "X" }] }, { name: "status", label: "Status", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] }]}
    />
  );
}
