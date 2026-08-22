import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState, PageHeader, StatCard, Table, Td } from "@stockflow/ui";
import { useApiQuery } from "../../lib/query";
import { formatDate, formatDateTime, formatPaise, paymentStatusOf } from "../../lib/utils";
import { StatusBadge, Tabs } from "../../components/common";
import type { CustomerProfile, Data } from "../../types";

export default function CustomerDetail() {
  const { id = "" } = useParams();
  const [tab, setTab] = useState("ledger");
  const { data, isLoading, error, refetch } = useApiQuery<Data<CustomerProfile>>(["customer", id], `/contacts/customers/${id}`);

  if (isLoading) return <LoadingState label="Loading customer…" />;
  if (error || !data) return <ErrorState message={error?.message ?? "Customer not found"} onRetry={() => void refetch()} />;

  const c = data.data;

  return (
    <div>
      <PageHeader
        title={c.name}
        description={`${c.type.replace(/_/g, " ")} · ${c.mobile ?? "no phone"}${c.gstin ? ` · GSTIN ${c.gstin}` : ""}`}
        actions={
          <Link to="/customers">
            <span className="text-sm font-medium text-blue-600 hover:text-blue-700">← Customers</span>
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total purchases" value={formatPaise(c.totalPurchases)} tone="blue" />
        <StatCard label="Invoices" value={String(c.totalInvoices)} tone="gray" />
        <StatCard label="Amount paid" value={formatPaise(c.amountPaid)} tone="green" />
        <StatCard label="Amount due" value={formatPaise(c.amountDue)} tone={c.amountDue > 0 ? "red" : "green"} />
      </div>

      <Tabs
        tabs={[
          { key: "ledger", label: "Ledger" },
          { key: "sales", label: "Sales" },
          { key: "payments", label: "Payments" },
          { key: "returns", label: "Returns" }
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "ledger" && (
        <Table headers={["Date", "Type", "Amount", "Balance", "Reference", "Note"]}>
          {c.ledger.map((e) => (
            <tr key={e.id}>
              <Td>{formatDateTime(e.createdAt)}</Td>
              <Td>
                <StatusBadge status={e.type} />
              </Td>
              <Td className={e.amountPaise >= 0 ? "font-medium text-red-600" : "font-medium text-emerald-600"}>
                {e.amountPaise >= 0 ? "+" : ""}
                {formatPaise(e.amountPaise)}
              </Td>
              <Td className="font-medium">{formatPaise(e.balanceAfter)}</Td>
              <Td>{e.referenceNumber ?? "—"}</Td>
              <Td>{e.note ?? "—"}</Td>
            </tr>
          ))}
          {c.ledger.length === 0 && (
            <tr>
              <Td colSpan={6} className="text-center text-slate-400">
                No ledger entries yet.
              </Td>
            </tr>
          )}
        </Table>
      )}

      {tab === "sales" && (
        <Table headers={["Invoice", "Date", "Total", "Paid", "Due", "Status"]}>
          {c.sales.map((s) => (
            <tr key={s.id}>
              <Td>
                <Link to={`/invoices/${s.id}`} className="font-medium text-blue-600 hover:text-blue-700">
                  {s.invoice?.number ?? s.id.slice(0, 8)}
                </Link>
              </Td>
              <Td>{formatDate(s.createdAt)}</Td>
              <Td>{formatPaise(s.totalPaise)}</Td>
              <Td>{formatPaise(s.amountPaidPaise)}</Td>
              <Td className={s.amountDuePaise > 0 ? "font-medium text-red-600" : ""}>{formatPaise(s.amountDuePaise)}</Td>
              <Td>
                <StatusBadge status={paymentStatusOf(s.amountDuePaise, s.totalPaise)} />
              </Td>
            </tr>
          ))}
          {c.sales.length === 0 && (
            <tr>
              <Td colSpan={6} className="text-center text-slate-400">
                No sales for this customer yet.
              </Td>
            </tr>
          )}
        </Table>
      )}

      {tab === "payments" && (
        <Table headers={["Date", "Method", "Reference", "Amount"]}>
          {c.payments.map((p) => (
            <tr key={p.id}>
              <Td>{formatDateTime(p.receivedAt)}</Td>
              <Td className="capitalize">{p.method.replace(/_/g, " ")}</Td>
              <Td>{p.reference ?? "—"}</Td>
              <Td className="font-medium text-emerald-600">{formatPaise(p.amountPaise)}</Td>
            </tr>
          ))}
          {c.payments.length === 0 && (
            <tr>
              <Td colSpan={4} className="text-center text-slate-400">
                No payments recorded yet.
              </Td>
            </tr>
          )}
        </Table>
      )}

      {tab === "returns" && (
        <Table headers={["Date", "Invoice", "Method", "Refund"]}>
          {c.returns.map((r) => (
            <tr key={r.id}>
              <Td>{formatDate(r.createdAt)}</Td>
              <Td>{r.sale?.invoice?.number ?? r.invoiceId?.slice(0, 8) ?? "—"}</Td>
              <Td className="capitalize">{r.refundMethod.replace(/_/g, " ")}</Td>
              <Td className="font-medium text-emerald-600">{formatPaise(r.refundAmountPaise)}</Td>
            </tr>
          ))}
          {c.returns.length === 0 && (
            <tr>
              <Td colSpan={4} className="text-center text-slate-400">
                No returns recorded yet.
              </Td>
            </tr>
          )}
        </Table>
      )}
    </div>
  );
}