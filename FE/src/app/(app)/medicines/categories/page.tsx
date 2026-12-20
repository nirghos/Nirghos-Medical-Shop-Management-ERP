"use client";
import { CrudPage } from "@/components/tables/CrudPage";

export default function Page() {
  return <CrudPage title="Medicine categories" endpoint="categories" module="medicines" columns={[{ key: "name", label: "Category" }, { key: "description", label: "Description" }]}
    fields={[{ name: "name", label: "Category name", required: true }, { name: "description", label: "Description", full: true }]} />;
}
