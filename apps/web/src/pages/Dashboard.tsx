import { Link } from "react-router-dom";
import { Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, StatCard, Table, Td, Th } from "@stockflow/ui";
import { useApiQuery } from "../lib/query";
import { formatDate, formatPaise, fmtQty, paymentStatusOf } from "../lib/utils";
import type { DashboardData, Data, Sale } from "../types";
import { StatusBadge } from "../components/common";
import { IconBox, IconPlus, IconPurchase, IconSuppliers, IconUsers } from "../components/Icons";

export default function Dashboard() {
  const { data, isLoading, error, refetch } = useApiQuery<Data<DashboardData>>(["dashboard"], "/dashboard");

  if (isLoading) return <LoadingState label="Loading dashboard…" />;
  if (error || !data) return <ErrorState message={error?.message ?? "Failed to load dashboard"} onRetry={() => void refetch()} />;

  const d = data.data;
  const s = d.stats;
  const maxTrend = Math.max(1, ...d.trend.map((t) => Math.max(t.salesPaise, t.purchasesPaise)));

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description="A live overview of your business."
        actions={
          <>
            <Link to="/sales/new">
              <Button size="sm">
                <IconPlus /> New Sale
              </Button>
            </Link>
            <Link to="/purchases/new">
              <Button size="sm" variant="secondary">
                <IconPurchase /> New Purchase
              </Button>
            </Link>
            <Link to="/products/new">
              <Button size="sm" variant="secondary">
                <IconBox /> Add Product
              </Button>
            </Link>
            <Link to="/customers?new=1">
              <Button size="sm" variant="secondary">
                <IconUsers /> Add Customer
              </Button>
            </Link>
            <Link to="/suppliers?new=1">
              <Button size="sm" variant="secondary">
                <IconSuppliers /> Add Supplier
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4 xl:grid-cols-6">
        <StatCard label="Today's sales" value={formatPaise(s.todaySales)} hint={`${s.todaySalesCount} invoices`} tone="blue" />
        <StatCard label="Today's purchases" value={formatPaise(s.todayPurchases)} tone="gray" />
        <StatCard label="Today's invoices" value={String(s.todayInvoices)} tone="gray" />
        <StatCard label="Total products" value={String(s.totalProducts)} tone="gray" />
        <StatCard label="Inventory value" value={formatPaise(s.totalInventoryValue)} tone="blue" />
        <StatCard label="Low stock" value={String(s.lowStockProducts)} tone="yellow" />
        <StatCard label="Out of stock" value={String(s.outOfStockProducts)} tone="red" />
        <StatCard label="Customer dues" value={formatPaise(s.pendingCustomerPayments)} tone="yellow" />
        <StatCard label="Supplier dues" value={formatPaise(s.pendingSupplierPayments)} tone="yellow" />
        <StatCard label="Customers" value={String(s.totalCustomers)} tone="gray" />
        <StatCard label="Suppliers" value={String(s.totalSuppliers)} tone="gray" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card title="Sales vs purchases (7 days)" className="xl:col-span-2">
          <div className="flex gap-6">
            {d.trend.map((t) => {
              const salesH = Math.round((t.salesPaise / maxTrend) * 160);
              const purH = Math.round((t.purchasesPaise / maxTrend) * 160);
              return (
                <div key={t.date} className="flex flex-1 flex-col items-center gap-1.5">
                  <div className="flex h-40 w-full items-end justify-center gap-1.5">
                    <div
                      className="w-3.5 rounded-t bg-blue-500"
                      style={{ height: `${Math.max(2, salesH)}px` }}
                      title={`Sales ${formatPaise(t.salesPaise)}`}
                    />
                    <div
                      className="w-3.5 rounded-t bg-slate-300"
                      style={{ height: `${Math.max(2, purH)}px` }}
                      title={`Purchases ${formatPaise(t.purchasesPaise)}`}
                    />
                  </div>
                  <span className="text-[10px] font-medium text-slate-400">
                    {formatDate(t.date).split(" ")[0]}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-3 flex items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" /> Sales
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" /> Purchases
            </span>
          </div>
        </Card>

        <Card title="Top selling products">
          {d.topProducts.length === 0 ? (
            <EmptyState title="No sales yet" description="Sales will appear here once you create invoices." />
          ) : (
            <div className="space-y-3">
              {d.topProducts.map((p, i) => (
                <div key={p.productId} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-500">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">{p.name}</p>
                    <p className="text-xs text-slate-400">
                      {fmtQty(p.quantity)} sold · {p.sku}
                    </p>
                  </div>
                  <span className="text-sm font-semibold text-slate-700">{formatPaise(p.amountPaise)}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card
          title="Low stock"
          action={
            <Link to="/inventory" className="text-xs font-medium text-blue-600 hover:text-blue-700">
              View stock
            </Link>
          }
        >
          {d.lowStock.length === 0 ? (
            <EmptyState title="All good" description="No products are running low on stock." />
          ) : (
            <Table headers={["Product", "SKU", "Stock", "Min"]}>
              {d.lowStock.map((p) => (
                <tr key={p.id}>
                  <Td>{p.name}</Td>
                  <Td>{p.sku}</Td>
                  <Td className={p.quantity <= 0 ? "font-medium text-red-600" : "font-medium text-amber-600"}>
                    {fmtQty(p.quantity)} {p.unit}
                  </Td>
                  <Td>{fmtQty(p.minimumStock)}</Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card
          title="Recent sales"
          action={
            <Link to="/invoices" className="text-xs font-medium text-blue-600 hover:text-blue-700">
              View all
            </Link>
          }
        >
          {d.recentSales.length === 0 ? (
            <EmptyState title="No sales yet" description="Create your first invoice to see it here." />
          ) : (
            <Table headers={["Invoice", "Customer", "Date", "Total", "Status"]}>
              {d.recentSales.map((sale: Sale) => (
                <tr key={sale.id}>
                  <Td>
                    <Link to={`/invoices/${sale.id}`} className="font-medium text-blue-600 hover:text-blue-700">
                      {sale.invoice?.number ?? "—"}
                    </Link>
                  </Td>
                  <Td>{sale.customer?.name ?? "Walk-in"}</Td>
                  <Td>{formatDate(sale.createdAt)}</Td>
                  <Td className="font-medium">{formatPaise(sale.totalPaise)}</Td>
                  <Td>
                    <StatusBadge status={sale.status} />
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>

      <div className="mt-6">
        <Card
          title="Recent invoices"
          action={
            <Link to="/invoices" className="text-xs font-medium text-blue-600 hover:text-blue-700">
              View all
            </Link>
          }
        >
          {d.recentInvoices.length === 0 ? (
            <EmptyState title="No invoices yet" />
          ) : (
            <Table headers={["Invoice", "Customer", "Issued", "Total", "Paid", "Due", "Payment"]}>
              {d.recentInvoices.map((inv) => {
                const sale = inv.sale;
                const status = sale ? paymentStatusOf(sale.amountDuePaise, sale.totalPaise) : "unpaid";
                return (
                  <tr key={inv.id}>
                    <Td>
                      <Link to={`/invoices/${inv.saleId}`} className="font-medium text-blue-600 hover:text-blue-700">
                        {inv.number}
                      </Link>
                    </Td>
                    <Td>{sale?.customer?.name ?? "Walk-in"}</Td>
                    <Td>{formatDate(inv.issuedAt)}</Td>
                    <Td className="font-medium">{formatPaise(sale?.totalPaise ?? 0)}</Td>
                    <Td>{formatPaise(sale?.amountPaidPaise ?? 0)}</Td>
                    <Td className={sale && sale.amountDuePaise > 0 ? "font-medium text-red-600" : ""}>
                      {formatPaise(sale?.amountDuePaise ?? 0)}
                    </Td>
                    <Td>
                      <StatusBadge status={status} />
                    </Td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}