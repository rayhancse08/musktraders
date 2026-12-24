"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/apiFetch";
import { apiPath } from "@/lib/api-config";
import { ReportDetail } from "@/types/report";

export function ReportDetailView({
  type,
  id,
}: {
  type: "monthly" | "yearly";
  id: string;
}) {
  const [report, setReport] = useState<ReportDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    apiFetch(apiPath(`reports/${type}/${id}`))
      .then(setReport)
      .catch((err: Error) => setError(err.message ?? "Could not load report detail"));
  }, [type, id]);

  useEffect(() => {
    const previousTitle = document.title;
    const printTitle = report
      ? report.type === "monthly"
        ? `Monthly_Report_${report.month_display}_${report.year}`
        : `Yearly_Report_${report.year}`
      : "\u00a0";

    const onBeforePrint = () => {
      document.title = printTitle;
    };
    const onAfterPrint = () => {
      document.title = previousTitle || "Musk Traders Inventory Solution — Order & Inventory";
    };
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);
    return () => {
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      onAfterPrint();
    };
  }, [report]);

  if (error) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <Link href="/report" className="text-sm font-medium text-slate-500 hover:text-slate-800">
          ← Back to Reports
        </Link>
        <p className="mt-4 text-sm text-red-600">{error}</p>
      </div>
    );
  }

  if (!report) {
    return <p className="p-8 text-sm text-slate-500">Loading report...</p>;
  }

  return (
    <div className="mx-auto max-w-4xl">
      <style>{`
        @media print {
          @page { margin: 12mm; size: auto; }
          html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
        }
      `}</style>

      {/* Top action bar (hidden when printing/saving as PDF) */}
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link
          href="/report"
          className="text-sm font-medium text-slate-500 hover:text-slate-800"
        >
          ← Back to Reports
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Download / Print PDF
        </button>
      </div>

      {/* Printable Report Sheet */}
      <article className="bg-white px-8 py-10 text-slate-900 shadow-sm border border-slate-200 rounded-xl print:border-0 print:rounded-none print:px-4 print:py-4 print:shadow-none">
        <header className="mb-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            {report.title}
          </h1>
        </header>

        {/* Section 1: Sales Data */}
        <section className="mb-8">
          <h2 className="mb-3 text-lg font-semibold text-slate-800">Sales Data</h2>
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
                  Product Name
                </th>
                <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
                  Store Name
                </th>
                <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                  Amount Sum
                </th>
                <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                  Total Sum
                </th>
              </tr>
            </thead>
            <tbody>
              {report.sales_data.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="border border-slate-300 px-3 py-6 text-center text-slate-400"
                  >
                    No sales data for this period.
                  </td>
                </tr>
              ) : (
                report.sales_data.map((product) =>
                  product.stores.map((store, idx) => (
                    <tr key={`${product.product_id}-${store.store_id}`}>
                      {idx === 0 && (
                        <td
                          rowSpan={product.stores.length}
                          className="border border-slate-300 px-3 py-2 align-middle font-medium text-slate-900"
                        >
                          {product.product_name}
                        </td>
                      )}
                      <td className="border border-slate-300 px-3 py-2 text-slate-700">
                        {store.store_name}
                      </td>
                      <td className="border border-slate-300 px-3 py-2 text-right font-mono text-slate-800">
                        {store.amount_sum}
                      </td>
                      {idx === 0 && (
                        <td
                          rowSpan={product.stores.length}
                          className="border border-slate-300 px-3 py-2 text-right align-middle font-mono font-medium text-slate-900"
                        >
                          {product.total_sum}
                        </td>
                      )}
                    </tr>
                  )),
                )
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td colSpan={3} className="border border-slate-300 px-3 py-2 text-left">
                  Total Sales
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                  {report.total_sales}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* Section 2: Top Selling Brand */}
        <section className="mb-8 break-inside-avoid">
          <h2 className="mb-3 text-lg font-semibold text-slate-800">Top Selling Brand</h2>
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
                  Brand Name
                </th>
                <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                  Total Sales
                </th>
                <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                  Carton
                </th>
              </tr>
            </thead>
            <tbody>
              {report.top_selling_brands.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="border border-slate-300 px-3 py-6 text-center text-slate-400"
                  >
                    No brand sales for this period.
                  </td>
                </tr>
              ) : (
                report.top_selling_brands.map((brand) => (
                  <tr key={brand.brand_id ?? brand.brand_name}>
                    <td className="border border-slate-300 px-3 py-2 text-slate-800">
                      {brand.brand_name}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-slate-800">
                      {brand.total_sales}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-slate-800">
                      {brand.carton}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td className="border border-slate-300 px-3 py-2 text-left">Total</td>
                <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                  {report.total_brand_sales}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                  {report.total_brand_cartons}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* Section 3: Top Selling Store */}
        <section className="mb-8 break-inside-avoid">
          <h2 className="mb-3 text-lg font-semibold text-slate-800">Top Selling Store</h2>
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
                  Store Name
                </th>
                <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                  Total Sales
                </th>
                <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                  Payment Due
                </th>
              </tr>
            </thead>
            <tbody>
              {report.top_selling_stores.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="border border-slate-300 px-3 py-6 text-center text-slate-400"
                  >
                    No store sales for this period.
                  </td>
                </tr>
              ) : (
                report.top_selling_stores.map((store) => (
                  <tr key={store.store_id}>
                    <td className="border border-slate-300 px-3 py-2 text-slate-800">
                      {store.store_name}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-slate-800">
                      {store.total_sales}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-slate-800">
                      {store.payment_due}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td className="border border-slate-300 px-3 py-2 text-left">Total</td>
                <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                  {report.total_store_sales}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                  {report.total_store_payment_due}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* Section 4: Return Products */}
        <section className="mb-8 break-inside-avoid">
          <h2 className="mb-3 text-lg font-semibold text-slate-800">Return Products</h2>
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
                  Product Name
                </th>
                <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                  Quantity
                </th>
              </tr>
            </thead>
            <tbody>
              {report.return_products.length === 0 ? (
                <tr>
                  <td
                    colSpan={2}
                    className="border border-slate-300 px-3 py-6 text-center text-slate-400"
                  >
                    No return products for this period.
                  </td>
                </tr>
              ) : (
                report.return_products.map((item) => (
                  <tr key={item.product_id}>
                    <td className="border border-slate-300 px-3 py-2 text-slate-800">
                      {item.product_name}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-slate-800">
                      {item.quantity}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td className="border border-slate-300 px-3 py-2 text-left">Total</td>
                <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                  {report.total_return_quantity}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>

        {/* Section 5: Damaged Products */}
        <section className="break-inside-avoid">
          <h2 className="mb-3 text-lg font-semibold text-slate-800">Damaged Products</h2>
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="border border-slate-300 px-3 py-2 text-left font-semibold">
                  Product Name
                </th>
                <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                  Quantity
                </th>
                <th className="border border-slate-300 px-3 py-2 text-right font-semibold">
                  Damage Value
                </th>
              </tr>
            </thead>
            <tbody>
              {report.damage_products.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="border border-slate-300 px-3 py-6 text-center text-slate-400"
                  >
                    No damaged products for this period.
                  </td>
                </tr>
              ) : (
                report.damage_products.map((item) => (
                  <tr key={item.product_id}>
                    <td className="border border-slate-300 px-3 py-2 text-slate-800">
                      {item.product_name}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-slate-800">
                      {item.quantity}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-slate-800">
                      {item.total_price}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-slate-50 font-semibold text-slate-900">
                <td className="border border-slate-300 px-3 py-2 text-left">Total</td>
                <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                  {report.total_damage_quantity}
                </td>
                <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                  {report.total_damage_price}
                </td>
              </tr>
            </tfoot>
          </table>
        </section>
      </article>
    </div>
  );
}
