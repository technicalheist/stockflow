import { Link } from "react-router-dom";
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, Table, Td } from "@stockflow/ui";
import { useApiQuery } from "../../lib/query";
import { formatDate, formatPaise, fmtQty } from "../../lib/utils";
import { StatusBadge } from "../../components/common";
import { IconPlus } from "../../components/Icons";
import type { Data, SalesReturn } from "../../types";

export default function SalesReturns() {
  const { data, isLoading, error, refetch } = useApiQuery<Data<SalesReturn[]>>(["returns-sales"], "/returns/sales");

  return (
    <div>
      <PageHeader
        title="Sales Returns"
        description="Goods returned by customers against invoices."
        actions={
          <Link to="/returns/sales/new">
            <Button size="sm">
              <IconPlus /> New Return
            </Button>
          </Link>
        }
      />

      {isLoading ? (
        <LoadingState label="Loading returns…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={() => void refetch()} />
      ) : !data || data.data.length === 0 ? (
        <EmptyState
          title="No sales returns yet"
          description="Returns against invoices will appear here."
          action={
            <Link to="/returns/sales/new">
              <Button size="sm">New Return</Button>
            </Link>
          }
        />
      ) : (
        <Table headers={["Invoice", "Date", "Customer", "Method", "Amount", "Items", "Status"]}>
          {data.data.map((r) => (
            <tr key={r.id}>
              <Td>
                <Link to={`/invoices/${r.saleId}`} className="font-semibold text-blue-600 hover:text-blue-700">
                  {r.sale?.invoice?.number ?? r.invoiceId?.slice(0, 8) ?? "—"}
                </Link>
              </Td>
              <Td>{formatDate(r.createdAt)}</Td>
              <Td>{r.customer?.name ?? "Walk-in"}</Td>
              <Td className="capitalize">{r.refundMethod.replace(/_/g, " ")}</Td>
              <Td className="font-medium text-emerald-600">{formatPaise(r.refundAmountPaise)}</Td>
              <Td>{(r.lines ?? []).map((l) => `${fmtQty(l.quantity)} ${l.product?.name ?? ""}`).join(", ")}</Td>
              <Td>
                <StatusBadge status={r.status} />
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}