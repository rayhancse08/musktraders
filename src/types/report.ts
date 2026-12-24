export type MonthlyReport = {
  id: number;
  year: number;
  month: number;
  month_display: string;
  purchase: string | null;
  warehouse_cost: string | null;
  sale: string | null;
  damage_product: string | null;
  return_quantity?: number;
  profit: string | null;
  sale_paid_payment: string | null;
  sale_due_payment: string | null;
  purchase_paid_payment: string | null;
  purchase_due_payment: string | null;
  created: string;
  updated: string;
};

export type YearlyReport = {
  id: number;
  year: number;
  purchase_amount: string | null;
  warehouse_cost_amount: string | null;
  sale_amount: string | null;
  damage_product?: string | null;
  return_quantity?: number;
  payment_send_amount: string | null;
  payment_receive_amount: string | null;
  created: string;
  updated: string;
};

export const MONTHS = [
  { value: 1,  label: 'January'   },
  { value: 2,  label: 'February'  },
  { value: 3,  label: 'March'     },
  { value: 4,  label: 'April'     },
  { value: 5,  label: 'May'       },
  { value: 6,  label: 'June'      },
  { value: 7,  label: 'July'      },
  { value: 8,  label: 'August'    },
  { value: 9,  label: 'September' },
  { value: 10, label: 'October'   },
  { value: 11, label: 'November'  },
  { value: 12, label: 'December'  },
];

export type ReportProductStoreRow = {
  store_id: number;
  store_name: string;
  amount_sum: string;
};

export type ReportSalesDataRow = {
  product_id: number;
  product_name: string;
  stores: ReportProductStoreRow[];
  total_sum: string;
};

export type ReportTopBrandRow = {
  brand_id: number | null;
  brand_name: string;
  total_sales: string;
  carton: number;
};

export type ReportTopStoreRow = {
  store_id: number;
  store_name: string;
  total_sales: string;
  payment_due: string;
};

export type ReportReturnProductRow = {
  product_id: number;
  product_name: string;
  quantity: number;
};

export type ReportDamageProductRow = {
  product_id: number;
  product_name: string;
  quantity: number;
  total_price: string;
};

export type ReportDetail = {
  id: number;
  type: "monthly" | "yearly";
  year: number;
  month?: number;
  month_display?: string;
  title: string;
  sales_data: ReportSalesDataRow[];
  total_sales: string;
  top_selling_brands: ReportTopBrandRow[];
  total_brand_sales: string;
  total_brand_cartons: number;
  top_selling_stores: ReportTopStoreRow[];
  total_store_sales: string;
  total_store_payment_due: string;
  return_products: ReportReturnProductRow[];
  total_return_quantity: number;
  damage_products: ReportDamageProductRow[];
  total_damage_quantity: number;
  total_damage_price: string;
};