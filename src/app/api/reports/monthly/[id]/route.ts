import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { withAuth, ok, noContent } from "@/lib/route-handler";
import { notDeleted } from "@/lib/api-utils";
import { buildReportDetail } from "@/lib/services/common-service";
import { monthDisplay } from "@/lib/services/helpers";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withAuth(async (_req, ctx?: Ctx) => {
  const { id } = await ctx!.params;
  const report = await prisma.monthlyReport.findFirst({
    where: { id: parseInt(id, 10), ...notDeleted() },
  });
  if (!report) return NextResponse.json({ detail: "Not found." }, { status: 404 });

  const start = new Date(report.year, report.month - 1, 1);
  const end = new Date(report.year, report.month, 0, 23, 59, 59);
  const detail = await buildReportDetail(start, end);
  const monthName = monthDisplay(report.month);

  return ok({
    id: report.id,
    type: "monthly" as const,
    year: report.year,
    month: report.month,
    month_display: monthName,
    title: `Monthly Report on ${monthName}, ${report.year}`,
    ...detail,
  });
});

export const DELETE = withAuth(async (_req, ctx?: Ctx) => {
  const { id } = await ctx!.params;
  await prisma.monthlyReport.update({ where: { id: parseInt(id, 10) }, data: { deletedAt: new Date() } });
  return noContent();
});
