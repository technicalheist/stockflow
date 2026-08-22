import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, Table, Td } from "@stockflow/ui";
import { useApiMutation, useApiQuery, useInvalidate } from "../lib/query";
import { formatDate, formatPaise, fmtQty, paymentStatusOf } from "../lib/utils";
import type { DashboardData, Data, NotificationsResponse } from "../types";
import { StatusBadge } from "../components/common";
import { IconBox, IconPlus, IconPurchase, IconSuppliers, IconUsers } from "../components/Icons";

function paiseToRupees(paise: number): number {
  return paise / 100;
}

const CHART_COLORS = {
  blue: "#2563eb",
  emerald: "#10b981",
  violet: "#8b5cf6",
  amber: "#f59e0b",
  rose: "#f43f5e",
  cyan: "#06b6d4",
  slate: "#94a3b8"
};

const PAYMENT_COLORS = ["#2563eb", "#10b981", "#8b5cf6", "#f59e0b", "#06b6d4"];

const METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  upi: "UPI",
  credit: "Credit",
  bank_transfer: "Bank transfer"
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(iso);
}

const NOTIFICATION_ICON: Record<string, { color: string; icon: string }> = {
  low_stock: { color: "#f59e0b", icon: "M12 9v4M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" },
  out_of_stock: { color: "#f43f5e", icon: "M6 18 18 6M6 6l12 12" },
  customer_due: { color: "#2563eb", icon: "M3 17l6-6 4 4 8-8M14 7h7v7" },
  supplier_due: { color: "#8b5cf6", icon: "M3 7l6 6 4-4 8 8M14 17h7v-7" },
  overdue_payment: { color: "#f43f5e", icon: "M12 8v4l2.5 2.5M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" },
  expiry: { color: "#d97706", icon: "M12 9v4M12 17h.01" },
  stock_adjustment: { color: "#06b6d4", icon: "M4 4v6h6M20 20v-6h-6M4 20l4-4 4 4 8-8" },
  invoice_cancellation: { color: "#f43f5e", icon: "M6 6l12 12M18 6 6 18" },
  sale_completed: { color: "#10b981", icon: "M20 6 9 17l-5-5" },
  purchase_received: { color: "#10b981", icon: "M20 12 12 4 4 12M5 12v8h14v-8" }
};

function tooltipStyle() {
  return {
    borderRadius: 12,
    border: "1px solid #e2e8f0",
    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)",
    fontSize: 13
  } as const;
}

export default function Dashboard() {
  const invalidate = useInvalidate();
  const { data, isLoading, error, refetch } = useApiQuery<Data<DashboardData>>(["dashboard"], "/dashboard");
  const notifications = useApiQuery<NotificationsResponse>(["notifications", "dashboard"], "/notifications?pageSize=8");
  const markRead = useApiMutation<Data<{ ok: boolean }>, { id: string }>(
    (vars) => `/notifications/${vars.id}/read`,
    "post",
    {
      onSuccess: () => invalidate(["notifications"])
    }
  );

  if (isLoading) return <LoadingState label="Loading dashboard…" />;
  if (error || !data) return <ErrorState message={error?.message ?? "Failed to load dashboard"} onRetry={() => void refetch()} />;

  const d = data.data;
  const s = d.stats;
  const a = d.analytics;

  const today = new Date();
  const todayLabel = today.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

  // Chart datasets
  const barData = d.trend.map((t) => ({
    day: formatDate(t.date).split(" ")[0],
    Sales: Math.round(paiseToRupees(t.salesPaise)),
    Purchases: Math.round(paiseToRupees(t.purchasesPaise))
  }));
  const monthlyData = a.monthlyTrend.map((m) => ({
    month: new Date(m.month + "-01").toLocaleDateString("en-IN", { month: "short" }),
    Sales: Math.round(paiseToRupees(m.salesPaise)),
    Purchases: Math.round(paiseToRupees(m.purchasesPaise))
  }));
  const donutData = a.byPaymentMethod.map((p, i) => ({
    name: METHOD_LABELS[p.method] ?? p.method,
    value: paiseToRupees(p._sum.amountPaise),
    color: PAYMENT_COLORS[i % PAYMENT_COLORS.length]
  }));
  const donutTotal = donutData.reduce((sum, x) => sum + x.value, 0);
  const stockData = [
    { name: "Healthy", value: d.stockStatusCounts.healthy, color: CHART_COLORS.emerald },
    { name: "Low", value: d.stockStatusCounts.low, color: CHART_COLORS.amber },
    { name: "Out of stock", value: d.stockStatusCounts.outOfStock, color: CHART_COLORS.rose }
  ];
  const stockTotal = d.stockStatusCounts.healthy + d.stockStatusCounts.low + d.stockStatusCounts.outOfStock;
  const maxTopProduct = Math.max(1, ...d.topProducts.map((p) => p.amountPaise));

  const sparkData = d.trend.map((t) => ({ v: Math.round(paiseToRupees(t.salesPaise)) }));

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={todayLabel}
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

      {/* Row 1 — four KPI cards, hero card styled larger */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 p-5 text-white shadow-lg shadow-blue-600/20">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-blue-200">Today's sales</p>
              <p className="mt-2 text-3xl font-bold">{formatPaise(s.todaySales)}</p>
              <p className="mt-1 text-sm text-blue-200">{s.todaySalesCount} invoices today</p>
            </div>
            <span className="rounded-xl bg-white/15 p-2.5">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 20V10M18 20V4M6 20v-4" />
              </svg>
            </span>
          </div>
          <div className="mt-3 h-12">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkData} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#ffffff" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="v" stroke="#ffffff" strokeWidth={2} fill="url(#sparkFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Today's purchases</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">{formatPaise(s.todayPurchases)}</p>
              <p className="mt-1 text-sm text-slate-400">{s.todayInvoices} invoices issued</p>
            </div>
            <span className="rounded-xl bg-violet-50 p-2.5 text-violet-600">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 4v16M4 12h16" />
              </svg>
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Gross profit (month)</p>
              <p className="mt-2 text-2xl font-bold text-emerald-600">{formatPaise(a.grossProfitPaise)}</p>
              <p className="mt-1 text-sm text-slate-400">
                {a.grossMargin.toFixed(1)}% margin · {formatPaise(a.monthRevenuePaise)} revenue
              </p>
            </div>
            <span className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 17l6-6 4 4 8-8M14 7h7v7" />
              </svg>
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Customer dues</p>
              <p className={`mt-2 text-2xl font-bold ${s.pendingCustomerPayments > 0 ? "text-amber-600" : "text-slate-900"}`}>
                {formatPaise(s.pendingCustomerPayments)}
              </p>
              <p className="mt-1 text-sm text-slate-400">
                {formatPaise(s.pendingSupplierPayments)} payable to suppliers
              </p>
            </div>
            <span className="rounded-xl bg-amber-50 p-2.5 text-amber-600">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M20 12H4M12 4v16" />
              </svg>
            </span>
          </div>
        </div>
      </div>

      {/* Row 2 — trend chart + payment mix */}
      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card title="Sales vs purchases" action={<span className="text-xs text-slate-400">Last 7 days</span>} className="xl:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
                />
                <Tooltip
                  cursor={{ fill: "#f8fafc" }}
                  contentStyle={tooltipStyle()}
                  formatter={(value, name) => [`₹${Number(value ?? 0).toLocaleString("en-IN")}`, String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: 13 }} />
                <Bar dataKey="Sales" radius={[6, 6, 0, 0]} fill={CHART_COLORS.blue} maxBarSize={28} />
                <Bar dataKey="Purchases" radius={[6, 6, 0, 0]} fill={CHART_COLORS.violet} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Payment methods" action={<span className="text-xs text-slate-400">This month</span>}>
          <div className="flex h-64 flex-col items-center justify-center">
            <div className="relative h-40 w-40">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={donutData.length > 0 ? donutData : [{ name: "No payments", value: 1, color: "#e2e8f0" }]}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={74}
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {(donutData.length > 0 ? donutData : [{ name: "No payments", value: 1, color: "#e2e8f0" }]).map(
                      (entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      )
                    )}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle()} formatter={(value) => `₹${Number(value ?? 0).toLocaleString("en-IN")}`} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-lg font-bold text-slate-900">₹{(donutTotal / 1000).toFixed(1)}k</p>
                <p className="text-xs text-slate-400">collected</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1">
              {donutData.map((p) => (
                <span key={p.name} className="flex items-center gap-1.5 text-xs text-slate-600">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                  {p.name}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Row 3 — monthly trend + top products */}
      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card title="Monthly performance" action={<span className="text-xs text-slate-400">Last 6 months</span>} className="xl:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART_COLORS.blue} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={CHART_COLORS.blue} stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="purchasesFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={CHART_COLORS.violet} stopOpacity={0.25} />
                    <stop offset="100%" stopColor={CHART_COLORS.violet} stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fontSize: 12, fill: "#64748b" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
                />
                <Tooltip
                  contentStyle={tooltipStyle()}
                  formatter={(value, name) => [`₹${Number(value ?? 0).toLocaleString("en-IN")}`, String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: 13 }} />
                <Area
                  type="monotone"
                  dataKey="Sales"
                  stroke={CHART_COLORS.blue}
                  strokeWidth={2.5}
                  fill="url(#salesFill)"
                />
                <Area
                  type="monotone"
                  dataKey="Purchases"
                  stroke={CHART_COLORS.violet}
                  strokeWidth={2.5}
                  fill="url(#purchasesFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Top selling products">
          {d.topProducts.length === 0 ? (
            <EmptyState title="No sales yet" description="Sales will appear here once you create invoices." />
          ) : (
            <div className="space-y-4">
              {d.topProducts.map((p, i) => {
                const width = Math.max(8, Math.round((p.amountPaise / maxTopProduct) * 100));
                const color = PAYMENT_COLORS[i % PAYMENT_COLORS.length];
                return (
                  <div key={p.productId}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
                          style={{ background: color }}
                        >
                          {i + 1}
                        </span>
                        <p className="truncate text-sm font-medium text-slate-800">{p.name}</p>
                      </div>
                      <span className="shrink-0 text-sm font-semibold text-slate-700">{formatPaise(p.amountPaise)}</span>
                    </div>
                    <div className="mt-1.5 ml-8 h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{ width: `${width}%`, background: `linear-gradient(90deg, ${color}, ${color}cc)` }}
                      />
                    </div>
                    <p className="ml-8 mt-0.5 text-[11px] text-slate-400">{fmtQty(p.quantity)} sold</p>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Row 4 — stock health + low stock + recent sales */}
      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <Card title="Stock health">
          <div className="flex flex-col items-center">
            <div className="relative h-44 w-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stockData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={80}
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {stockData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle()} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <p className="text-lg font-bold text-slate-900">{stockTotal}</p>
                <p className="text-xs text-slate-400">products</p>
              </div>
            </div>
            <div className="mt-4 grid w-full grid-cols-3 gap-2">
              {stockData.map((entry) => (
                <div key={entry.name} className="rounded-lg bg-slate-50 px-2 py-2 text-center">
                  <p className="text-sm font-bold" style={{ color: entry.color }}>
                    {entry.value}
                  </p>
                  <p className="text-[10px] leading-tight text-slate-500">{entry.name}</p>
                </div>
              ))}
            </div>
            <Link to="/inventory" className="mt-3 text-xs font-medium text-blue-600 hover:text-blue-700">
              View stock
            </Link>
          </div>
        </Card>

        <Card title="Low stock alerts">
          {d.lowStock.length === 0 ? (
            <EmptyState title="All good" description="No products are running low on stock." />
          ) : (
            <Table headers={["Product", "Stock", "Min"]}>
              {d.lowStock.map((p) => (
                <tr key={p.id}>
                  <Td>
                    <p className="font-medium text-slate-800">{p.name}</p>
                    <p className="text-xs text-slate-400">{p.sku}</p>
                  </Td>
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
          title="Notifications"
          action={
            <span className="text-xs text-slate-400">
              {notifications.data?.unread ? `${notifications.data.unread} unread` : "All caught up"}
            </span>
          }
        >
          {notifications.isLoading ? (
            <LoadingState label="Loading notifications…" />
          ) : !notifications.data || notifications.data.data.length === 0 ? (
            <EmptyState title="No notifications" description="Alerts for stock, payments and sales will appear here." />
          ) : (
            <div className="max-h-96 space-y-1.5 overflow-y-auto">
              {notifications.data.data.map((n) => {
                const meta = NOTIFICATION_ICON[n.type] ?? { color: "#64748b", icon: "M12 5v14M5 12h14" };
                return (
                  <button
                    key={n.id}
                    className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors hover:bg-slate-50 ${
                      n.readAt ? "border-slate-100 bg-white" : "border-blue-100 bg-blue-50/50"
                    }`}
                    onClick={() => void markRead.mutate({ id: n.id })}
                  >
                    <span
                      className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                      style={{ background: `${meta.color}1a`, color: meta.color }}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d={meta.icon} />
                      </svg>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-slate-800">{n.title}</span>
                        {!n.readAt && <span className="h-2 w-2 shrink-0 rounded-full bg-blue-500" />}
                      </span>
                      {n.message && <span className="mt-0.5 block truncate text-xs text-slate-500">{n.message}</span>}
                      <span className="mt-0.5 block text-[11px] text-slate-400">{timeAgo(n.createdAt)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Row 5 — recent invoices */}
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