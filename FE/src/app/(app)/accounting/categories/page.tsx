"use client";
import { CrudPage } from "@/components/tables/CrudPage";
export default function Page() {
  return <CrudPage title="Expense heads" endpoint="expense-categories" module="accounting" columns={[{ key: "name", label: "Expense head" }]} fields={[{ name: "name", label: "Name", required: true }]} />;
}
