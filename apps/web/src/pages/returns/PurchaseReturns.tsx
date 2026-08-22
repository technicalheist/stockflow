import { Link } from "react-router-dom";
import { Button, EmptyState, ErrorState, LoadingState, PageHeader, Table, Td } from "@stockflow/ui";
import { useApiQuery } from "../../lib/query";
import { formatDate, formatPaise, fmtQty } from "../../lib/utils";
import { StatusBadge } from "../../components/common";
import { IconPlus } from "../../components/Icons";
import type { Data, PurchaseReturn } from "../../types";

export default function PurchaseReturns() {
  const { data, isLoading, error, refetch } = useApiQuery<Data<PurchaseReturn[]>>(["returns-purchases"], "/returns/purchases");

  return (
    <div>
      <PageHeader
        title="Purchase Returns"
        description="Goods returned to suppliers."
        actions={
          <Link to="/returns/purchases/new">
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
          title="No purchase returns yet"
          description="Returns against purchases will appear here."
          action={
            <Link to="/returns/purchases/new">
              <Button size="sm">New Return</Button>
            </Link>
          }
        />
      ) : (
        <Table headers={["Purchase", "Date", "Supplier", "Method", "Amount", "Items", "Status"]}>
          {data.data.map((r) => (
            <tr key={r.id}>
              <Td>
                <Link to={`/purchases/${r.purchaseId}`} className="font-semibold text-blue-600 hover:text-blue-700">
                  {r.purchaseId.slice(0, 8)}
                </Link>
              </Td>
              <Td>{formatDate(r.createdAt)}</Td>
              <Td>{r.supplier?.name ?? "—"}</Td>
              <Td className="capitalize">{r.creditMethod.replace(/_/g, " ")}</Td>
              <Td className="font-medium text-emerald-600">{formatPaise(r.creditAmountPaise)}</Td>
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