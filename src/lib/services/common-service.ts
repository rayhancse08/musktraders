import { prisma } from "../prisma";
import { notDeleted } from "../api-utils";
import { dec, decOrNull, dateStr, isoDate, num, monthDisplay, pct, COST_TYPE_LABELS } from "./helpers";
import type { Store, Vendor, MonthlyPlan, YearlyPlan, MonthlyReport } from "@prisma/client";

// ── Generic CRUD helpers ─────────────────────────────────────────────────────

export async function listSimple<T extends { id: number; name: string; createdAt: Date; updatedAt: Date }>(
  model: { findMany: (args: unknown) => Promise<T[]>; count: (args: unknown) => Promise<number> },
  params: { search?: string; page?: number }
) {
  const page = params.page ?? 1;
  const pageSize = 20;
  const where: Record<string, unknown> = { ...notDeleted() };
  if (params.search) where.name = { contains: params.search, mode: "insensitive" };

  const [items, count] = await Promise.all([
    model.findMany({ where, orderBy: { id: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    model.count({ where }),
  ]);

  return {
    results: items.map((item) => ({
      id: item.id,
      name: item.name,
      created: isoDate(item.createdAt),
      updated: isoDate(item.updatedAt),
    })),
    count,
  };
}

export function serializeStore(s: Store) {
  return {
    id: s.id,
    name: s.name,
    city: s.city,
    phone_number: s.phoneNumber,
    email: s.email,
    address: s.address,
    discount_type: s.discountType,
    discount: dec(s.discount),
    tax_id: s.taxId,
  };
}

export function serializeVendor(v: Vendor) {
  return {
    id: v.id,
    name: v.name,
    phone_number: v.phoneNumber,
    email: v.email,
    address: v.address,
    created: isoDate(v.createdAt),
    updated: isoDate(v.updatedAt),
  };
}

// ── Monthly file pattern (tax, cashin, warehouse cost) ───────────────────────

export function serializeMonthlyFile(file: {
  id: number; year: number; month: number;
  createdAt: Date; updatedAt: Date;
}, totalAmount: number, itemCount: number, companyName?: string | null, companyId?: number | null) {
  return {
    id: file.id,
    year: file.year,
    month: file.month,
    month_display: monthDisplay(file.month),
    company_name: companyId ?? null,
    company_name_str: companyName ?? null,
    total_amount: dec(totalAmount),
    total_cost: dec(totalAmount),
    item_count: itemCount,
    created: isoDate(file.createdAt),
    updated: isoDate(file.updatedAt),
  };
}

// ── Plans ────────────────────────────────────────────────────────────────────

export async function computeMonthlyPlanAchieve(year: number, month: number) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);

  const { serializeSale, SALE_INCLUDE } = await import("./sale-service");
  const sales = await prisma.sale.findMany({
    where: { ...notDeleted(), date: { gte: start, lte: end } },
    include: SALE_INCLUDE,
  });

  const salesAchieve = sales.map(serializeSale).reduce((a, s) => a + num(s.total), 0);

  const costs = await prisma.warehouseCostItem.findMany({
    where: { ...notDeleted(), month: { year, month, ...notDeleted() } },
  });
  const spent = costs.reduce((a, c) => a + num(c.amount), 0);

  return { salesAchieve, spent };
}

export async function serializeMonthlyPlan(plan: MonthlyPlan) {
  const { salesAchieve, spent } = await computeMonthlyPlanAchieve(plan.year, plan.month);
  const target = num(plan.salesTarget);
  const budget = num(plan.budget);
  return {
    id: plan.id,
    year: plan.year,
    month: plan.month,
    month_display: monthDisplay(plan.month),
    sales_target: decOrNull(plan.salesTarget),
    sales_achieve: dec(salesAchieve),
    achievement_pct: pct(salesAchieve, target),
    budget: decOrNull(plan.budget),
    spent: dec(spent),
    budget_used_pct: pct(spent, budget),
    created: isoDate(plan.createdAt),
    updated: isoDate(plan.updatedAt),
  };
}

export async function serializeYearlyPlan(plan: YearlyPlan) {
  const start = new Date(plan.year, 0, 1);
  const end = new Date(plan.year, 11, 31, 23, 59, 59);

  const { serializeSale, SALE_INCLUDE } = await import("./sale-service");
  const sales = await prisma.sale.findMany({
    where: { ...notDeleted(), date: { gte: start, lte: end } },
    include: SALE_INCLUDE,
  });
  const salesAchieve = sales.map(serializeSale).reduce((a, s) => a + num(s.total), 0);

  const costs = await prisma.warehouseCostItem.findMany({
    where: { ...notDeleted(), month: { year: plan.year, ...notDeleted() } },
  });
  const spent = costs.reduce((a, c) => a + num(c.amount), 0);

  const target = num(plan.salesTarget);
  const budget = num(plan.budget);

  return {
    id: plan.id,
    year: plan.year,
    sales_target: decOrNull(plan.salesTarget),
    sales_achieve: dec(salesAchieve),
    achievement_pct: pct(salesAchieve, target),
    budget: decOrNull(plan.budget),
    spent: dec(spent),
    budget_used_pct: pct(spent, budget),
    created: isoDate(plan.createdAt),
    updated: isoDate(plan.updatedAt),
  };
}
// ── Reports ──────────────────────────────────────────────────────────────────

export async function recalculateMonthlyReport(year: number, month: number) {
  const start = new Date(year, month - 1, 1);
  const end = new Date(year, month, 0, 23, 59, 59);

  const { serializeSale, SALE_INCLUDE } = await import("./sale-service");
  const [purchases, sales, costs, damages] = await Promise.all([
    prisma.purchase.findMany({
      where: { ...notDeleted(), date: { gte: start, lte: end } },
      include: { purchaseItems: { include: { product: true } }, purchasePayments: { where: notDeleted() } },
    }),
    prisma.sale.findMany({
      where: { ...notDeleted(), date: { gte: start, lte: end } },
      include: SALE_INCLUDE,
    }),
    prisma.warehouseCostItem.findMany({
      where: { ...notDeleted(), month: { year, month, ...notDeleted() } },
    }),
    prisma.damageProduct.findMany({
      where: { ...notDeleted(), date: { gte: start, lte: end } },
    }),
  ]);

  const { purchaseItemsTotal } = await import("./purchase-service");
  const purchaseAmt = purchases.reduce((a, p) => a + purchaseItemsTotal(p.purchaseItems), 0);
  const warehouseCost = costs.reduce((a, c) => a + num(c.amount), 0);
  const saleAmt = sales.map(serializeSale).reduce((a, s) => a + num(s.total), 0);
  const damageAmt = damages.reduce((a, d) => a + num(d.price), 0);
  const profit = sales.map(serializeSale).reduce((a, s) => a + num(s.profit), 0) - damageAmt;
  const salePaid = sales.map(serializeSale).reduce((a, s) => a + num(s.payment), 0);
  const saleDue = sales.map(serializeSale).reduce((a, s) => a + num(s.payment_due), 0);
  const purchasePaid = purchases.reduce((a, p) =>
    a + p.purchasePayments.reduce((s, pay) => s + num(pay.amount), 0), 0);
  const purchaseDue = purchaseAmt - purchasePaid;

  return {
    purchase: purchaseAmt,
    warehouseCost,
    sale: saleAmt,
    damageProduct: damageAmt,
    profit,
    salePaidPayment: salePaid,
    saleDuePayment: saleDue,
    purchasePaidPayment: purchasePaid,
    purchaseDuePayment: purchaseDue,
  };
}

export function serializeMonthlyReport(r: MonthlyReport) {
  return {
    id: r.id,
    year: r.year,
    month: r.month,
    month_display: monthDisplay(r.month),
    purchase: decOrNull(r.purchase),
    warehouse_cost: decOrNull(r.warehouseCost),
    sale: decOrNull(r.sale),
    damage_product: decOrNull(r.damageProduct),
    profit: decOrNull(r.profit),
    sale_paid_payment: decOrNull(r.salePaidPayment),
    sale_due_payment: decOrNull(r.saleDuePayment),
    purchase_paid_payment: decOrNull(r.purchasePaidPayment),
    purchase_due_payment: decOrNull(r.purchaseDuePayment),
    created: isoDate(r.createdAt),
    updated: isoDate(r.updatedAt),
  };
}

export async function buildReportDetail(start: Date, end: Date) {
  const { calcSale, calcSaleItem } = await import("../sale-math");
  const [sales, returns, damages] = await Promise.all([
    prisma.sale.findMany({
      where: { ...notDeleted(), date: { gte: start, lte: end } },
      include: {
        store: true,
        saleItems: {
          include: {
            product: { include: { brand: true } },
            productLots: { orderBy: { id: "asc" } },
          },
        },
        salePayments: { where: notDeleted() },
      },
    }),
    prisma.returnProduct.findMany({
      where: { ...notDeleted(), date: { gte: start, lte: end } },
      include: { product: true },
    }),
    prisma.damageProduct.findMany({
      where: { ...notDeleted(), date: { gte: start, lte: end } },
      include: { product: true },
    }),
  ]);

  const productMap = new Map<
    number,
    {
      product_id: number;
      product_name: string;
      total_sum: number;
      stores: Map<number, { store_id: number; store_name: string; amount_sum: number }>;
    }
  >();

  const brandMap = new Map<
    string,
    { brand_id: number | null; brand_name: string; total_sales: number; carton: number }
  >();

  const storeMap = new Map<
    number,
    { store_id: number; store_name: string; total_sales: number; payment_due: number }
  >();

  let totalSales = 0;

  for (const sale of sales) {
    const itemCalcs = sale.saleItems.map((item) => {
      const calc = calcSaleItem({
        price: num(item.price),
        quantity: item.quantity,
        discount: num(item.discount),
        lots: item.productLots.map((lot) => ({
          quantity: lot.saleQuantity,
          purchasePrice: num(lot.purchasePrice),
        })),
      });

      const amount = calc.totalPrice;
      totalSales += amount;

      // Sales Data: Product -> Store
      const productName = item.product.name || `Product #${item.productId}`;
      let prodEntry = productMap.get(item.productId);
      if (!prodEntry) {
        prodEntry = {
          product_id: item.productId,
          product_name: productName,
          total_sum: 0,
          stores: new Map(),
        };
        productMap.set(item.productId, prodEntry);
      }
      prodEntry.total_sum += amount;

      let prodStoreEntry = prodEntry.stores.get(sale.storeId);
      if (!prodStoreEntry) {
        prodStoreEntry = {
          store_id: sale.storeId,
          store_name: sale.store.name,
          amount_sum: 0,
        };
        prodEntry.stores.set(sale.storeId, prodStoreEntry);
      }
      prodStoreEntry.amount_sum += amount;

      // Top Selling Brand
      const brandId = item.product.brandId ?? null;
      const brandName = item.product.brand?.name || "Unbranded";
      const brandKey = brandId !== null ? String(brandId) : "unbranded";
      let brandEntry = brandMap.get(brandKey);
      if (!brandEntry) {
        brandEntry = { brand_id: brandId, brand_name: brandName, total_sales: 0, carton: 0 };
        brandMap.set(brandKey, brandEntry);
      }
      brandEntry.total_sales += amount;
      brandEntry.carton += item.quantity;

      return { ...calc, quantity: item.quantity };
    });

    // Top Selling Store
    const saleTotals = calcSale({
      items: itemCalcs,
      shippingCharge: num(sale.shippingCharge),
      discountType: sale.discountType,
      discountAmount: num(sale.discountAmount),
      payments: sale.salePayments.map((p) => num(p.amount)),
    });

    let storeEntry = storeMap.get(sale.storeId);
    if (!storeEntry) {
      storeEntry = {
        store_id: sale.storeId,
        store_name: sale.store.name,
        total_sales: 0,
        payment_due: 0,
      };
      storeMap.set(sale.storeId, storeEntry);
    }
    storeEntry.total_sales += saleTotals.total;
    storeEntry.payment_due += saleTotals.paymentDue;
  }

  const sales_data = Array.from(productMap.values())
    .sort((a, b) => a.product_name.localeCompare(b.product_name))
    .map((p) => ({
      product_id: p.product_id,
      product_name: p.product_name,
      total_sum: p.total_sum.toFixed(4),
      stores: Array.from(p.stores.values())
        .sort((a, b) => a.store_name.localeCompare(b.store_name))
        .map((s) => ({
          store_id: s.store_id,
          store_name: s.store_name,
          amount_sum: s.amount_sum.toFixed(4),
        })),
    }));

  const top_selling_brands = Array.from(brandMap.values())
    .sort((a, b) => b.total_sales - a.total_sales)
    .map((b) => ({
      brand_id: b.brand_id,
      brand_name: b.brand_name,
      total_sales: b.total_sales.toFixed(4),
      carton: b.carton,
    }));

  const totalBrandSales = Array.from(brandMap.values()).reduce((a, b) => a + b.total_sales, 0);
  const totalBrandCartons = Array.from(brandMap.values()).reduce((a, b) => a + b.carton, 0);

  const top_selling_stores = Array.from(storeMap.values())
    .sort((a, b) => b.total_sales - a.total_sales)
    .map((s) => ({
      store_id: s.store_id,
      store_name: s.store_name,
      total_sales: s.total_sales.toFixed(4),
      payment_due: s.payment_due.toFixed(4),
    }));

  const totalStoreSales = Array.from(storeMap.values()).reduce((a, s) => a + s.total_sales, 0);
  const totalStorePaymentDue = Array.from(storeMap.values()).reduce((a, s) => a + s.payment_due, 0);

  // Return Products grouped by product
  const returnMap = new Map<number, { product_id: number; product_name: string; quantity: number }>();
  for (const r of returns) {
    const existing = returnMap.get(r.productId);
    if (existing) {
      existing.quantity += r.quantity;
    } else {
      returnMap.set(r.productId, {
        product_id: r.productId,
        product_name: r.product.name || `Product #${r.productId}`,
        quantity: r.quantity,
      });
    }
  }
  const return_products = Array.from(returnMap.values()).sort((a, b) => b.quantity - a.quantity);
  const totalReturnQuantity = return_products.reduce((a, r) => a + r.quantity, 0);

  // Damaged Products grouped by product
  const damageMap = new Map<
    number,
    { product_id: number; product_name: string; quantity: number; total_price: number }
  >();
  for (const d of damages) {
    const price = num(d.price);
    const existing = damageMap.get(d.productId);
    if (existing) {
      existing.quantity += d.quantity;
      existing.total_price += price;
    } else {
      damageMap.set(d.productId, {
        product_id: d.productId,
        product_name: d.product.name || `Product #${d.productId}`,
        quantity: d.quantity,
        total_price: price,
      });
    }
  }
  const damage_products = Array.from(damageMap.values())
    .sort((a, b) => b.total_price - a.total_price)
    .map((d) => ({
      product_id: d.product_id,
      product_name: d.product_name,
      quantity: d.quantity,
      total_price: d.total_price.toFixed(4),
    }));
  const totalDamageQuantity = Array.from(damageMap.values()).reduce((a, d) => a + d.quantity, 0);
  const totalDamagePrice = Array.from(damageMap.values()).reduce((a, d) => a + d.total_price, 0);

  return {
    sales_data,
    total_sales: totalSales.toFixed(4),
    top_selling_brands,
    total_brand_sales: totalBrandSales.toFixed(4),
    total_brand_cartons: totalBrandCartons,
    top_selling_stores,
    total_store_sales: totalStoreSales.toFixed(4),
    total_store_payment_due: totalStorePaymentDue.toFixed(4),
    return_products,
    total_return_quantity: totalReturnQuantity,
    damage_products,
    total_damage_quantity: totalDamageQuantity,
    total_damage_price: totalDamagePrice.toFixed(4),
  };
}

export { COST_TYPE_LABELS };
