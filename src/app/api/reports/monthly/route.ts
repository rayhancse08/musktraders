import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withAuth, ok, created } from "@/lib/route-handler";
import { notDeleted, parseJson } from "@/lib/api-utils";
import { recalculateMonthlyReport, serializeMonthlyReport } from "@/lib/services/common-service";

export const GET = withAuth(async (req: NextRequest) => {
  const year = parseInt(req.nextUrl.searchParams.get("year") ?? String(new Date().getFullYear()), 10);
  const [reports, returns] = await Promise.all([
    prisma.monthlyReport.findMany({
      where: { year, ...notDeleted() },
      orderBy: { month: "asc" },
    }),
    prisma.returnProduct.findMany({
      where: {
        ...notDeleted(),
        date: { gte: new Date(year, 0, 1), lte: new Date(year, 11, 31, 23, 59, 59) },
      },
      select: { date: true, quantity: true },
    }),
  ]);

  const returnsByMonth = new Map<number, number>();
  for (const r of returns) {
    const m = r.date.getMonth() + 1;
    returnsByMonth.set(m, (returnsByMonth.get(m) ?? 0) + r.quantity);
  }

  return ok({
    results: reports.map((r) => ({
      ...serializeMonthlyReport(r),
      return_quantity: returnsByMonth.get(r.month) ?? 0,
    })),
    count: reports.length,
  });
});

export const POST = withAuth(async (req: NextRequest) => {
  const body = await parseJson<Record<string, string>>(req);
  const year = parseInt(body.year, 10);
  const month = parseInt(body.month, 10);
  const computed = await recalculateMonthlyReport(year, month);

  const report = await prisma.monthlyReport.upsert({
    where: { year_month: { year, month } },
    create: {
      year, month,
      purchase: computed.purchase,
      warehouseCost: computed.warehouseCost,
      sale: computed.sale,
      damageProduct: computed.damageProduct,
      profit: computed.profit,
      salePaidPayment: computed.salePaidPayment,
      saleDuePayment: computed.saleDuePayment,
      purchasePaidPayment: computed.purchasePaidPayment,
      purchaseDuePayment: computed.purchaseDuePayment,
    },
    update: {
      purchase: computed.purchase,
      warehouseCost: computed.warehouseCost,
      sale: computed.sale,
      damageProduct: computed.damageProduct,
      profit: computed.profit,
      salePaidPayment: computed.salePaidPayment,
      saleDuePayment: computed.saleDuePayment,
      purchasePaidPayment: computed.purchasePaidPayment,
      purchaseDuePayment: computed.purchaseDuePayment,
    },
  });
  return created(serializeMonthlyReport(report));
});
