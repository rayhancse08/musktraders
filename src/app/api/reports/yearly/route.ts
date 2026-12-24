import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { withAuth, ok, created } from "@/lib/route-handler";
import { notDeleted, parseJson } from "@/lib/api-utils";
import { decOrNull, isoDate } from "@/lib/services/helpers";

export const GET = withAuth(async () => {
  const [reports, damages, returns] = await Promise.all([
    prisma.yearlyReport.findMany({ where: notDeleted(), orderBy: { year: "desc" } }),
    prisma.damageProduct.findMany({ where: notDeleted(), select: { date: true, price: true } }),
    prisma.returnProduct.findMany({ where: notDeleted(), select: { date: true, quantity: true } }),
  ]);

  const damageByYear = new Map<number, number>();
  for (const d of damages) {
    const y = d.date.getFullYear();
    damageByYear.set(y, (damageByYear.get(y) ?? 0) + Number(d.price ?? 0));
  }

  const returnByYear = new Map<number, number>();
  for (const r of returns) {
    const y = r.date.getFullYear();
    returnByYear.set(y, (returnByYear.get(y) ?? 0) + r.quantity);
  }

  return ok({
    results: reports.map((r) => ({
      id: r.id, year: r.year,
      purchase_amount: decOrNull(r.purchaseAmount),
      warehouse_cost_amount: decOrNull(r.warehouseCostAmount),
      sale_amount: decOrNull(r.saleAmount),
      damage_product: (damageByYear.get(r.year) ?? 0).toFixed(4),
      return_quantity: returnByYear.get(r.year) ?? 0,
      payment_send_amount: decOrNull(r.paymentSendAmount),
      payment_receive_amount: decOrNull(r.paymentReceiveAmount),
      created: isoDate(r.createdAt), updated: isoDate(r.updatedAt),
    })),
    count: reports.length,
  });
});

export const POST = withAuth(async (req: NextRequest) => {
  const body = await parseJson<Record<string, string>>(req);
  const year = parseInt(body.year, 10);

  const monthlyReports = await prisma.monthlyReport.findMany({ where: { year, ...notDeleted() } });
  const purchaseAmount = monthlyReports.reduce((a, r) => a + Number(r.purchase ?? 0), 0);
  const warehouseCostAmount = monthlyReports.reduce((a, r) => a + Number(r.warehouseCost ?? 0), 0);
  const saleAmount = monthlyReports.reduce((a, r) => a + Number(r.sale ?? 0), 0);
  const paymentSendAmount = monthlyReports.reduce((a, r) => a + Number(r.purchasePaidPayment ?? 0), 0);
  const paymentReceiveAmount = monthlyReports.reduce((a, r) => a + Number(r.salePaidPayment ?? 0), 0);

  const report = await prisma.yearlyReport.upsert({
    where: { year },
    create: { year, purchaseAmount, warehouseCostAmount, saleAmount, paymentSendAmount, paymentReceiveAmount },
    update: { purchaseAmount, warehouseCostAmount, saleAmount, paymentSendAmount, paymentReceiveAmount },
  });

  return created({
    id: report.id, year: report.year,
    purchase_amount: decOrNull(report.purchaseAmount),
    warehouse_cost_amount: decOrNull(report.warehouseCostAmount),
    sale_amount: decOrNull(report.saleAmount),
    payment_send_amount: decOrNull(report.paymentSendAmount),
    payment_receive_amount: decOrNull(report.paymentReceiveAmount),
    created: isoDate(report.createdAt), updated: isoDate(report.updatedAt),
  });
});
