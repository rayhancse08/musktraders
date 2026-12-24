"use client";

import React from "react";
import { useParams } from "next/navigation";
import { ReportDetailView } from "@/components/Reports/ReportDetailView";

export default function YearlyReportDetailPage() {
  const params = useParams<{ id: string }>();
  if (!params?.id) return null;
  return <ReportDetailView type="yearly" id={params.id} />;
}
