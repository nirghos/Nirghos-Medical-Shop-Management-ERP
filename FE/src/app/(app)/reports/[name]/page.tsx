"use client";
import { use } from "react";
import { ReportTable } from "@/components/reports/ReportTable";

export default function Page({ params }: { params: Promise<{ name: string }> }) {
  const { name } = use(params);
  return <ReportTable name={name} />;
}
