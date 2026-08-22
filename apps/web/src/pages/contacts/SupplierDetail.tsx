import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ErrorState, LoadingState, PageHeader, StatCard, Table, Td } from "@stockflow/ui";
import { useApiQuery } from "../../lib/query";
import { formatDate, formatDateTime, formatPaise, paymentStatusOf } from "../../lib/utils";
import { StatusBadge, Tabs } from "../../components/common";
import type { Data, SupplierProfile } from "../../types";

export default function SupplierDetail() {
  const { id = "" } = useParams();
  const [tab, setTab] = useState("ledger");
  const { data, isLoading, error, refetch } = useApiQuery<Data<SupplierProfile>>(["supplier", id], `/contacts/suppliers/${id}`);

  if (isLoading) return <LoadingState label="Loading supplier…" />;
  if (error || !data) return <ErrorState message={error?.message ?? "Supplier not found"} onRetry={() => void refetch()} />;

  const s = data.data;

  return (
    <div>
      <PageHeader
        title={s.name}
        description={`${s.contactPerson ? `${s.contactPerson} · ` : ""}${s.mobile ?? "no phone"}${s.gstin ? ` · GSTIN ${s.gstin}` : ""}`}
        actions={
          <Link to="/suppliers">
            <span className="text-sm font-medium text-blue-600 hover:text-blue-700">← Suppliers</span>
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Total purchases" value={formatPaise(s.totalPurchases)} tone="blue" />
        <StatCard label="Purchase invoices" value={String(s.purchaseInvoices)} tone="gray" />
        <StatCard label="Amount paid" value={formatPaise(s.amountPaid)} tone="green" />
        <StatCard label="Amount payable" value={formatPaise(s.amountPayable)} tone={s.amountPayable > 0 ? "red" : "green"} />
      </div>

      <Tabs
        tabs={[
          { key: "ledger", label: "Ledger" },
          { key: "purchases", label: "Purchases" },
          { key: "payments", label: "Payments" },
          { key: "returns", label: "Returns" }
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === "ledger" && (
        <Table headers={["Date", "Type", "Amount", "Balance", "Reference", "Note"]}>
          {s.ledger.map((e) => (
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
          {s.ledger.length === 0 && (
            <tr>
              <Td colSpan={6} className="text-center text-slate-400">
                No ledger entries yet.
              </Td>
            </tr>
          )}
        </Table>
      )}

      {tab === "purchases" && (
        <Table headers={["ID", "Date", "Total", "Paid", "Due", "Status"]}>
          {s.purchases.map((p) => (
            <tr key={p.id}>
              <Td>
                <Link to={`/purchases/${p.id}`} className="font-medium text-blue-600 hover:text-blue-700">
                  {p.id.slice(0, 8)}
                </Link>
              </Td>
              <Td>{formatDate(p.createdAt)}</Td>
              <Td>{formatPaise(p.totalPaise)}</Td>
              <Td>{formatPaise(p.amountPaidPaise)}</Td>
              <Td className={p.amountDuePaise > 0 ? "font-medium text-red-600" : ""}>{formatPaise(p.amountDuePaise)}</Td>
              <Td>
                <StatusBadge status={paymentStatusOf(p.amountDuePaise, p.totalPaise)} />
              </Td>
            </tr>
          ))}
          {s.purchases.length === 0 && (
            <tr>
              <Td colSpan={6} className="text-center text-slate-400">
                No purchases from this supplier yet.
              </Td>
            </tr>
          )}
        </Table>
      )}

      {tab === "payments" && (
        <Table headers={["Date", "Method", "Reference", "Amount"]}>
          {s.payments.map((p) => (
            <tr key={p.id}>
              <Td>{formatDateTime(p.paidAt)}</Td>
              <Td className="capitalize">{p.method.replace(/_/g, " ")}</Td>
              <Td>{p.reference ?? "—"}</Td>
              <Td className="font-medium text-emerald-600">{formatPaise(p.amountPaise)}</Td>
            </tr>
          ))}
          {s.payments.length === 0 && (
            <tr>
              <Td colSpan={4} className="text-center text-slate-400">
                No payments recorded yet.
              </Td>
            </tr>
          )}
        </Table>
      )}

      {tab === "returns" && (
        <Table headers={["Date", "Purchase", "Method", "Credit"]}>
          {s.returns.map((r) => (
            <tr key={r.id}>
              <Td>{formatDate(r.createdAt)}</Td>
              <Td>{r.purchaseId.slice(0, 8)}</Td>
              <Td className="capitalize">{r.creditMethod.replace(/_/g, " ")}</Td>
              <Td className="font-medium text-emerald-600">{formatPaise(r.creditAmountPaise)}</Td>
            </tr>
          ))}
          {s.returns.length === 0 && (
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