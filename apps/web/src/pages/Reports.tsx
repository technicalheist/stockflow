import { useState } from "react";
import { Button, EmptyState, ErrorState, Input, LoadingState, PageHeader, Select, StatCard, Table, Td } from "@stockflow/ui";
import { useApiQuery } from "../lib/query";
import { dateInputValue, formatPaise, fmtQty, qs } from "../lib/utils";
import { StatusBadge, Tabs } from "../components/common";
import type {
  Category,
  Customer,
  Data,
  DuesResponse,
  InventoryReportResponse,
  Location,
  Paginated,
  Product,
  ReportProfit,
  ReportPurchasesSummary,
  ReportReturnsSummary,
  ReportSalesSummary,
  ReportTax,
  Supplier
} from "../types";

interface Filters {
  from: string;
  to: string;
  locationId: string;
  productId: string;
  categoryId: string;
  customerId: string;
  supplierId: string;
}

const EMPTY_FILTERS: Filters = { from: "", to: "", locationId: "", productId: "", categoryId: "", customerId: "", supplierId: "" };

export default function Reports() {
  const [tab, setTab] = useState("sales");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);

  function buildQuery(extra: Record<string, string | undefined> = {}) {
    return qs({
      from: filters.from ? new Date(filters.from + "T00:00:00").toISOString() : undefined,
      to: filters.to ? new Date(filters.to + "T23:59:59").toISOString() : undefined,
      locationId: filters.locationId || undefined,
      productId: filters.productId || undefined,
      categoryId: filters.categoryId || undefined,
      customerId: filters.customerId || undefined,
      supplierId: filters.supplierId || undefined,
      ...extra
    });
  }

  return (
    <div>
      <PageHeader title="Reports" description="Business insights across sales, purchases, inventory and tax." />

      <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">From</label>
          <Input type="date" className="w-40" value={filters.from} onChange={(e) => setFilters((f) => ({ ...f, from: e.target.value }))} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-500">To</label>
          <Input type="date" className="w-40" value={filters.to} onChange={(e) => setFilters((f) => ({ ...f, to: e.target.value }))} />
        </div>
        {(tab === "sales" || tab === "purchases" || tab === "business") && <LocationFilter value={filters.locationId} onChange={(v) => setFilters((f) => ({ ...f, locationId: v }))} />}
        {tab === "sales" && <CustomerFilter value={filters.customerId} onChange={(v) => setFilters((f) => ({ ...f, customerId: v }))} />}
        {tab === "purchases" && <SupplierFilter value={filters.supplierId} onChange={(v) => setFilters((f) => ({ ...f, supplierId: v }))} />}
        {(tab === "sales" || tab === "inventory") && <ProductFilter value={filters.productId} onChange={(v) => setFilters((f) => ({ ...f, productId: v }))} />}
        {(tab === "sales" || tab === "inventory") && <CategoryFilter value={filters.categoryId} onChange={(v) => setFilters((f) => ({ ...f, categoryId: v }))} />}
        <Button variant="secondary" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
          Clear filters
        </Button>
      </div>

      <Tabs
        tabs={[
          { key: "sales", label: "Sales" },
          { key: "purchases", label: "Purchases" },
          { key: "inventory", label: "Inventory" },
          { key: "business", label: "Business" },
          { key: "dues", label: "Dues" },
          { key: "returns", label: "Returns" }
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "sales" && <SalesTab query={buildQuery()} />}
      {tab === "purchases" && <PurchasesTab query={buildQuery()} />}
      {tab === "inventory" && <InventoryTab query={buildQuery()} />}
      {tab === "business" && <BusinessTab query={buildQuery()} />}
      {tab === "dues" && <DuesTab />}
      {tab === "returns" && <ReturnsTab query={buildQuery()} />}
    </div>
  );
}

function LocationFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useApiQuery<Data<Location[]>>(["locations"], "/business/locations");
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-500">Location</label>
      <Select className="w-44" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All locations</option>
        {data?.data.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

function ProductFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useApiQuery<Paginated<Product>>(["products", "all"], "/catalog/products?pageSize=100&status=all");
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-500">Product</label>
      <Select className="w-52" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All products</option>
        {data?.data.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

function CategoryFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useApiQuery<Data<Category[]>>(["catalog-categories"], "/catalog/categories");
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-500">Category</label>
      <Select className="w-44" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All categories</option>
        {data?.data.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

function CustomerFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useApiQuery<Paginated<Customer>>(["customers", "all"], "/contacts/customers?pageSize=100");
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-500">Customer</label>
      <Select className="w-44" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All customers</option>
        {data?.data.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

function SupplierFilter({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { data } = useApiQuery<Paginated<Supplier>>(["suppliers", "all"], "/contacts/suppliers?pageSize=100");
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-slate-500">Supplier</label>
      <Select className="w-44" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">All suppliers</option>
        {data?.data.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

function SalesTab({ query }: { query: string }) {
  const summary = useApiQuery<Data<ReportSalesSummary>>(["reports", "sales-summary", query], `/reports/sales/summary${query}`);
  const daily = useApiQuery<Data<Array<{ date: string; totalPaise: number; count: number }>>>(["reports", "sales-daily", query], `/reports/sales/daily${query}`);
  const products = useApiQuery<Data<Array<{ name: string; sku: string; quantity: number; amountPaise: number }>>>(["reports", "sales-products", query], `/reports/sales/products${query}`);
  const customers = useApiQuery<Data<Array<{ name: string; totalPaise: number; count: number }>>>(["reports", "sales-customers", query], `/reports/sales/customers${query}`);

  if (summary.isLoading) return <LoadingState label="Loading sales report…" />;
  if (summary.error) return <ErrorState message={summary.error.message} onRetry={() => void summary.refetch()} />;
  const s = summary.data?.data;
  if (!s) return null;

  const maxDaily = Math.max(1, ...(daily.data?.data ?? []).map((d) => d.totalPaise));

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total sales" value={formatPaise(s.totalSales)} tone="blue" />
        <StatCard label="Tax collected" value={formatPaise(s.taxCollected)} tone="gray" />
        <StatCard label="Amount paid" value={formatPaise(s.amountPaid)} tone="green" />
        <StatCard label="Amount due" value={formatPaise(s.amountDue)} tone={s.amountDue > 0 ? "yellow" : "green"} />
        <StatCard label="Invoices" value={String(s.invoiceCount)} tone="gray" />
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-800">Daily sales trend</p>
        {daily.isLoading ? (
          <LoadingState label="Loading trend…" />
        ) : daily.error ? (
          <ErrorState message={daily.error.message} onRetry={() => void daily.refetch()} />
        ) : !daily.data || daily.data.data.length === 0 ? (
          <EmptyState title="No data in this range" />
        ) : (
          <div className="flex items-end gap-2">
            {daily.data.data.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-1">
                <div className="h-32 w-full bg-slate-50" style={{ display: "flex", alignItems: "flex-end" }}>
                  <div
                    className="w-full rounded-t bg-blue-500"
                    style={{ height: `${Math.max(2, Math.round((d.totalPaise / maxDaily) * 128))}px` }}
                    title={`${d.date}: ${formatPaise(d.totalPaise)}`}
                  />
                </div>
                <span className="text-[10px] font-medium text-slate-400">
                  {dateInputValue(d.date).slice(5)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-800">By payment method</p>
        {s.byPaymentMethod.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">No payments in this range.</p>
        ) : (
          <Table headers={["Method", "Amount"]}>
            {s.byPaymentMethod.map((m, i) => (
              <tr key={i}>
                <Td className="capitalize">{m.method.replace(/_/g, " ")}</Td>
                <Td className="font-medium">{formatPaise(m._sum.amountPaise ?? 0)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-800">Top products</p>
          {products.isLoading ? (
            <LoadingState label="Loading…" />
          ) : products.error ? (
            <ErrorState message={products.error.message} onRetry={() => void products.refetch()} />
          ) : !products.data || products.data.data.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-400">No product sales in this range.</p>
          ) : (
            <Table headers={["Product", "Qty", "Amount"]}>
              {products.data.data.map((p) => (
                <tr key={p.sku}>
                  <Td>
                    <p className="font-medium text-slate-800">{p.name}</p>
                    <p className="text-xs text-slate-400">{p.sku}</p>
                  </Td>
                  <Td>{fmtQty(p.quantity)}</Td>
                  <Td className="font-medium">{formatPaise(p.amountPaise)}</Td>
                </tr>
              ))}
            </Table>
          )}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-800">By customer</p>
          {customers.isLoading ? (
            <LoadingState label="Loading…" />
          ) : customers.error ? (
            <ErrorState message={customers.error.message} onRetry={() => void customers.refetch()} />
          ) : !customers.data || customers.data.data.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-400">No customer sales in this range.</p>
          ) : (
            <Table headers={["Customer", "Invoices", "Amount"]}>
              {customers.data.data.map((c) => (
                <tr key={c.name}>
                  <Td className="font-medium text-slate-800">{c.name}</Td>
                  <Td>{c.count}</Td>
                  <Td className="font-medium">{formatPaise(c.totalPaise)}</Td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      </div>
    </div>
  );
}

function PurchasesTab({ query }: { query: string }) {
  const summary = useApiQuery<Data<ReportPurchasesSummary>>(["reports", "purchases-summary", query], `/reports/purchases/summary${query}`);
  const monthly = useApiQuery<Data<Array<{ month: string; totalPaise: number; count: number }>>>(["reports", "purchases-monthly", query], `/reports/purchases/monthly${query}`);
  const suppliers = useApiQuery<Data<Array<{ name: string; totalPaise: number; count: number }>>>(["reports", "purchases-suppliers", query], `/reports/purchases/suppliers${query}`);

  if (summary.isLoading) return <LoadingState label="Loading purchases report…" />;
  if (summary.error) return <ErrorState message={summary.error.message} onRetry={() => void summary.refetch()} />;
  const s = summary.data?.data;
  if (!s) return null;

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total purchases" value={formatPaise(s.totalPurchases)} tone="blue" />
        <StatCard label="Tax paid" value={formatPaise(s.taxPaid)} tone="gray" />
        <StatCard label="Amount paid" value={formatPaise(s.amountPaid)} tone="green" />
        <StatCard label="Amount due" value={formatPaise(s.amountDue)} tone={s.amountDue > 0 ? "yellow" : "green"} />
        <StatCard label="Purchases" value={String(s.purchaseCount)} tone="gray" />
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-800">Monthly purchases</p>
        {monthly.isLoading ? (
          <LoadingState label="Loading…" />
        ) : monthly.error ? (
          <ErrorState message={monthly.error.message} onRetry={() => void monthly.refetch()} />
        ) : !monthly.data || monthly.data.data.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">No purchases in this range.</p>
        ) : (
          <Table headers={["Month", "Count", "Total"]}>
            {monthly.data.data.map((m) => (
              <tr key={m.month}>
                <Td className="font-medium">{m.month}</Td>
                <Td>{m.count}</Td>
                <Td className="font-medium">{formatPaise(m.totalPaise)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-800">By supplier</p>
        {suppliers.isLoading ? (
          <LoadingState label="Loading…" />
        ) : suppliers.error ? (
          <ErrorState message={suppliers.error.message} onRetry={() => void suppliers.refetch()} />
        ) : !suppliers.data || suppliers.data.data.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-400">No supplier purchases in this range.</p>
        ) : (
          <Table headers={["Supplier", "Count", "Total"]}>
            {suppliers.data.data.map((sp) => (
              <tr key={sp.name}>
                <Td className="font-medium text-slate-800">{sp.name}</Td>
                <Td>{sp.count}</Td>
                <Td className="font-medium">{formatPaise(sp.totalPaise)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}

function InventoryTab({ query }: { query: string }) {
  const { data, isLoading, error, refetch } = useApiQuery<InventoryReportResponse>(["reports", "inventory-stock", query], `/reports/inventory/stock${query}`);

  if (isLoading) return <LoadingState label="Loading inventory report…" />;
  if (error || !data) return <ErrorState message={error?.message ?? "Failed to load"} onRetry={() => void refetch()} />;

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Stock value" value={formatPaise(data.summary.totalValue)} tone="blue" />
        <StatCard label="Low stock" value={String(data.summary.lowStock)} tone="yellow" />
        <StatCard label="Out of stock" value={String(data.summary.outOfStock)} tone="red" />
        <StatCard label="Dead stock" value={String(data.summary.deadStockCount)} tone="gray" />
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-800">Current stock</p>
        <Table headers={["Product", "Category", "Stock", "Min", "Status", "Value"]}>
          {data.data.map((r) => (
            <tr key={r.productId}>
              <Td>
                <p className="font-medium text-slate-800">{r.name}</p>
                <p className="text-xs text-slate-400">{r.sku}</p>
              </Td>
              <Td>{r.category}</Td>
              <Td>{fmtQty(r.quantity)}</Td>
              <Td>{fmtQty(r.minimumStock)}</Td>
              <Td>
                <StatusBadge status={r.status} />
              </Td>
              <Td className="font-medium">{formatPaise(r.stockValue)}</Td>
            </tr>
          ))}
        </Table>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-800">Fast moving</p>
          <Table headers={["Product", "Stock", "Value"]}>
            {data.fastMoving.map((r) => (
              <tr key={r.productId}>
                <Td className="font-medium text-slate-800">{r.name}</Td>
                <Td>{fmtQty(r.quantity)}</Td>
                <Td className="font-medium">{formatPaise(r.stockValue)}</Td>
              </tr>
            ))}
          </Table>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-slate-800">Dead stock</p>
          {data.deadStock.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-400">No dead stock.</p>
          ) : (
            <Table headers={["Product", "Stock", "Value"]}>
              {data.deadStock.map((r) => (
                <tr key={r.productId}>
                  <Td className="font-medium text-slate-800">{r.name}</Td>
                  <Td>{fmtQty(r.quantity)}</Td>
                  <Td className="font-medium">{formatPaise(r.stockValue)}</Td>
                </tr>
              ))}
            </Table>
          )}
        </div>
      </div>
    </div>
  );
}

function BusinessTab({ query }: { query: string }) {
  const profit = useApiQuery<Data<ReportProfit>>(["reports", "profit", query], `/reports/business/profit${query}`);
  const tax = useApiQuery<Data<ReportTax>>(["reports", "tax", query], `/reports/business/tax${query}`);

  if (profit.isLoading || tax.isLoading) return <LoadingState label="Loading business report…" />;
  if (profit.error) return <ErrorState message={profit.error.message} onRetry={() => void profit.refetch()} />;
  if (tax.error) return <ErrorState message={tax.error.message} onRetry={() => void tax.refetch()} />;
  const p = profit.data?.data;
  const t = tax.data?.data;
  if (!p || !t) return null;

  return (
    <div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Revenue (excl. tax)" value={formatPaise(p.revenue)} tone="blue" />
        <StatCard label="Cost of goods" value={formatPaise(p.costOfGoods)} tone="gray" />
        <StatCard label="Gross profit" value={formatPaise(p.grossProfit)} tone={p.grossProfit >= 0 ? "green" : "red"} />
        <StatCard label="Gross margin" value={`${p.grossMargin.toFixed(1)}%`} tone="gray" />
      </div>

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-800">Profit summary</p>
        <Table headers={["Metric", "Value"]}>
          <tr>
            <Td>Sales including tax</Td>
            <Td className="font-medium">{formatPaise(p.salesIncludingTax)}</Td>
          </tr>
          <tr>
            <Td>Purchases including tax</Td>
            <Td className="font-medium">{formatPaise(p.purchasesIncludingTax)}</Td>
          </tr>
          <tr>
            <Td>Tax collected on sales</Td>
            <Td className="font-medium">{formatPaise(p.taxCollected)}</Td>
          </tr>
          <tr>
            <Td>Tax paid on purchases</Td>
            <Td className="font-medium">{formatPaise(p.taxPaid)}</Td>
          </tr>
        </Table>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-3 text-sm font-semibold text-slate-800">GST summary</p>
        <Table headers={["Metric", "Value"]}>
          <tr>
            <Td>Output tax (collected)</Td>
            <Td className="font-medium">{formatPaise(t.outputTaxPaise)}</Td>
          </tr>
          <tr>
            <Td>Input tax (paid)</Td>
            <Td className="font-medium">{formatPaise(t.inputTaxPaise)}</Td>
          </tr>
          <tr>
            <Td>Net GST payable</Td>
            <Td className="font-semibold text-red-600">{formatPaise(t.netPayablePaise)}</Td>
          </tr>
          <tr>
            <Td>Taxable sales</Td>
            <Td className="font-medium">{formatPaise(t.taxableSalesPaise)}</Td>
          </tr>
          <tr>
            <Td>Taxable purchases</Td>
            <Td className="font-medium">{formatPaise(t.taxablePurchasesPaise)}</Td>
          </tr>
        </Table>
      </div>
    </div>
  );
}

function DuesTab() {
  const customers = useApiQuery<DuesResponse>(["reports", "dues-customers"], "/reports/dues/customers");
  const suppliers = useApiQuery<DuesResponse>(["reports", "dues-suppliers"], "/reports/dues/suppliers");

  if (customers.isLoading || suppliers.isLoading) return <LoadingState label="Loading dues…" />;
  if (customers.error) return <ErrorState message={customers.error.message} onRetry={() => void customers.refetch()} />;
  if (suppliers.error) return <ErrorState message={suppliers.error.message} onRetry={() => void suppliers.refetch()} />;

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-1 text-sm font-semibold text-slate-800">Customer dues</p>
        <p className="mb-3 text-sm font-medium text-red-600">Total {formatPaise(customers.data?.totalDue ?? 0)}</p>
        {!customers.data || customers.data.data.length === 0 ? (
          <EmptyState title="No outstanding customer dues" />
        ) : (
          <Table headers={["Customer", "Mobile", "Due"]}>
            {customers.data.data.map((c) => (
              <tr key={c.id}>
                <Td className="font-medium text-slate-800">{c.name}</Td>
                <Td>{c.mobile ?? "—"}</Td>
                <Td className="font-medium text-red-600">{formatPaise(c.balance)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="mb-1 text-sm font-semibold text-slate-800">Supplier dues</p>
        <p className="mb-3 text-sm font-medium text-red-600">Total {formatPaise(suppliers.data?.totalDue ?? 0)}</p>
        {!suppliers.data || suppliers.data.data.length === 0 ? (
          <EmptyState title="No outstanding supplier dues" />
        ) : (
          <Table headers={["Supplier", "Mobile", "Due"]}>
            {suppliers.data.data.map((s) => (
              <tr key={s.id}>
                <Td className="font-medium text-slate-800">{s.name}</Td>
                <Td>{s.mobile ?? "—"}</Td>
                <Td className="font-medium text-red-600">{formatPaise(s.balance)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </div>
  );
}

function ReturnsTab({ query }: { query: string }) {
  const { data, isLoading, error, refetch } = useApiQuery<Data<ReportReturnsSummary>>(["reports", "returns", query], `/reports/returns/summary${query}`);

  if (isLoading) return <LoadingState label="Loading returns report…" />;
  if (error || !data) return <ErrorState message={error?.message ?? "Failed to load"} onRetry={() => void refetch()} />;
  const s = data.data;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard label="Sales returns value" value={formatPaise(s.salesReturnValuePaise)} tone="yellow" />
      <StatCard label="Sales returns" value={String(s.salesReturnCount)} tone="gray" />
      <StatCard label="Purchase returns value" value={formatPaise(s.purchaseReturnValuePaise)} tone="yellow" />
      <StatCard label="Purchase returns" value={String(s.purchaseReturnCount)} tone="gray" />
    </div>
  );
}